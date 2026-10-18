import type { DisconnectReason, Participant, RemoteTrack, Room, Track } from 'livekit-client';
import { create } from 'zustand';
import type {
  ActiveCallDto,
  CallEndedEvent,
  CallIncomingEvent,
  CallJoinResponse,
  CallMode,
  CallMutePayload,
  CallParticipantsEvent,
  CallRecordingEvent,
  CallScreenEvent,
  CallStartedEvent,
  TurnCredentials,
} from '@messenger/shared';
import { api } from '@/lib/api';
import { type AckError, emitWithAck, socket } from '@/lib/socket';
import { sounds } from '@/lib/sounds';
import { useChat } from './chat';

/**
 * One store for both media paths. The server picks the path (call:start / call:join acks):
 * - 'p2p': 1:1 WebRTC through our signaling (call:invite/answer/ice), RTCPeerConnection below.
 * - 'sfu': LiveKit room (group calls, and every call while the org records calls).
 * The UI talks only to the actions here; the non-serializable objects live in module scope.
 */

export type CallStatus =
  | 'idle'
  /** Ringing the other side (1:1). */
  | 'outgoing'
  | 'incoming'
  /** SFU join token in hand, waiting for the user to accept the "this call is recorded" notice. */
  | 'prejoin'
  | 'connecting'
  | 'active';

export type EndReason = CallEndedEvent['reason'] | 'error';

/** One participant of an SFU call, as the UI renders it. */
export interface CallTile {
  userId: string;
  isLocal: boolean;
  micOn: boolean;
  camTrack: Track | null;
  screenTrack: Track | null;
  speaking: boolean;
}

/** An SFU call in one of my conversations (the "Join" banner). */
export interface ActiveCallInfo {
  callId: string;
  conversationId: string;
  startedBy: string;
  video: boolean;
  recorded: boolean;
  participantIds: string[];
  screenSharerId: string | null;
}

interface CallState {
  status: CallStatus;
  mode: CallMode | null;
  callId: string | null;
  conversationId: string | null;
  /** The other user of a 1:1 call. */
  peerUserId: string | null;
  /** Group call (GroupCallView) rather than 1:1 (CallOverlay). */
  isGroup: boolean;
  video: boolean;
  /** Who started the call (moderation rights in the UI; the server enforces them). */
  hostId: string | null;
  /** The server says this call is recorded. */
  recorded: boolean;
  /** Live recording state (call:recording); starts equal to `recorded`. */
  recording: boolean;
  /** P2P media. */
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  /** P2P: my own screen while I share (local preview). */
  localScreen: MediaStream | null;
  /** SFU participants (local first). */
  tiles: CallTile[];
  activeSpeakerId: string | null;
  participantIds: string[];
  muted: boolean;
  cameraOff: boolean;
  /** I am sharing my screen. */
  sharing: boolean;
  /** Who shares a screen right now (me, the peer, or a group member). */
  screenSharerId: string | null;
  /** P2P: the peer negotiated a video transceiver, so replaceTrack sharing works. */
  peerCanShare: boolean;
  startedAt: number | null;
  lastEnded: { reason: EndReason; at: number; message?: string; code?: string } | null;
  /** SFU calls in my conversations, by conversationId. */
  active: Record<string, ActiveCallInfo>;

  /** Starts a call in a conversation. `consented`: the user already saw the recording notice. */
  start(conversationId: string, video: boolean, opts?: { consented?: boolean }): Promise<void>;
  /** Joins a running SFU call (banner, or accepting an SFU ring). */
  join(callId: string, opts?: { consented?: boolean; conversationId?: string }): Promise<void>;
  /** Accepts the pre-join recording notice and publishes media. */
  confirmJoin(): Promise<void>;
  accept(): Promise<void>;
  reject(): void;
  hangup(): void;
  toggleMic(): Promise<void>;
  toggleCam(): Promise<void>;
  /** Starts or stops my screen share. Rejects with NotAllowedError when the user cancels the picker. */
  toggleScreen(): Promise<void>;
  muteParticipant(userId: string, kind: CallMutePayload['kind']): Promise<void>;
  removeParticipant(userId: string): Promise<void>;
  endForAll(): Promise<void>;
  loadActive(): Promise<void>;

  onIncoming(e: CallIncomingEvent): void;
  onAnswered(e: { callId: string; sdp: string }): Promise<void>;
  onIce(e: { callId: string; candidate: RTCIceCandidateInit }): Promise<void>;
  onEnded(e: CallEndedEvent): void;
  onStarted(e: CallStartedEvent): void;
  onParticipants(e: CallParticipantsEvent): void;
  onRecording(e: CallRecordingEvent): void;
  onScreen(e: CallScreenEvent): void;
}

/** getDisplayMedia exists (desktop browsers). Mobile browsers can still watch a share. */
export const screenShareSupported =
  typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getDisplayMedia === 'function';

// ---------------------------------------------------------------------------
// Module-scope media objects
// ---------------------------------------------------------------------------

// P2P
let pc: RTCPeerConnection | null = null;
let remoteOffer: string | null = null;
let pendingLocalIce: RTCIceCandidateInit[] = [];
let pendingRemoteIce: RTCIceCandidateInit[] = [];
let screenStream: MediaStream | null = null;

// SFU. The LiveKit SDK is loaded on the first SFU call, so P2P-only sessions never download it.
type LiveKit = typeof import('livekit-client');
let LK: LiveKit | null = null;
const loadLiveKit = async () => (LK ??= await import('livekit-client'));
let room: Room | null = null;
let pendingJoin: CallJoinResponse | null = null;
const audioEls = new Map<string, HTMLMediaElement>();

async function iceServers(): Promise<RTCIceServer[]> {
  try {
    const creds = await api<TurnCredentials>('/calls/turn-credentials');
    return creds.iceServers as RTCIceServer[];
  } catch {
    return [];
  }
}

function getMedia(video: boolean) {
  return navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true },
    video: video ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false,
  });
}

const myId = () => useChat.getState().userId;

function conversationInfo(conversationId: string) {
  const c = useChat.getState().conversations[conversationId];
  const me = myId();
  const isGroup = c ? c.type !== 'direct' : false;
  const peer = c && c.type === 'direct' ? (c.members.find((m) => m.userId !== me)?.userId ?? null) : null;
  return { isGroup, peer };
}

/** The P2P video sender (always negotiated, even in voice calls). */
function videoTransceiver(): RTCRtpTransceiver | undefined {
  return pc?.getTransceivers().find((t) => t.receiver.track?.kind === 'video' && t.currentDirection !== 'stopped');
}

/** The callId the server attached to a CALL_IN_PROGRESS error, if any. */
function existingCallId(err: AckError): string | null {
  const d = err.data as { callId?: string } | string | undefined;
  if (typeof d === 'string' && d) return d;
  if (d && typeof d === 'object' && typeof d.callId === 'string') return d.callId;
  return null;
}

function snapshot(r: Room): CallTile[] {
  const all: Participant[] = [r.localParticipant, ...r.remoteParticipants.values()];
  return all.map((p) => {
    const cam = p.getTrackPublication(LK!.Track.Source.Camera);
    const scr = p.getTrackPublication(LK!.Track.Source.ScreenShare);
    return {
      userId: p.identity,
      isLocal: p === r.localParticipant,
      micOn: p.isMicrophoneEnabled,
      camTrack: cam?.track && !cam.isMuted ? cam.track : null,
      screenTrack: scr?.track && !scr.isMuted ? scr.track : null,
      speaking: p.isSpeaking,
    };
  });
}

function endReasonFor(reason: DisconnectReason | undefined): EndReason {
  if (reason === LK!.DisconnectReason.PARTICIPANT_REMOVED) return 'removed';
  if (reason === LK!.DisconnectReason.ROOM_DELETED) return 'ended-by-host';
  if (reason === LK!.DisconnectReason.CLIENT_INITIATED || reason === LK!.DisconnectReason.ROOM_CLOSED) return 'ended';
  return 'failed';
}

export const useCall = create<CallState>((set, get) => {
  const cleanup = (reason: EndReason | null, message?: string, code?: string) => {
    sounds.stop('ring');
    sounds.stop('ringback');
    pc?.close();
    pc = null;
    remoteOffer = null;
    pendingLocalIce = [];
    pendingRemoteIce = [];
    screenStream?.getTracks().forEach((t) => t.stop());
    screenStream = null;
    pendingJoin = null;
    const r = room;
    room = null;
    if (r) void r.disconnect();
    for (const el of audioEls.values()) el.remove();
    audioEls.clear();
    get().localStream?.getTracks().forEach((t) => t.stop());
    set({
      status: 'idle',
      mode: null,
      callId: null,
      conversationId: null,
      peerUserId: null,
      isGroup: false,
      hostId: null,
      recorded: false,
      recording: false,
      localStream: null,
      remoteStream: null,
      localScreen: null,
      tiles: [],
      activeSpeakerId: null,
      participantIds: [],
      muted: false,
      cameraOff: false,
      sharing: false,
      screenSharerId: null,
      peerCanShare: false,
      startedAt: null,
      lastEnded: reason ? { reason, at: Date.now(), message, code } : get().lastEnded,
    });
  };

  const fail = (err: unknown) => {
    const e = err as AckError;
    cleanup(e.code === 'BUSY' ? 'busy' : 'error', e.message, e.code);
  };

  // ---------------------------------------------------------------- P2P ----

  const createPeer = async () => {
    const peer = new RTCPeerConnection({ iceServers: await iceServers() });
    const remote = new MediaStream();
    set({ remoteStream: remote });
    peer.ontrack = (ev) => {
      ev.streams[0]?.getTracks().forEach((t) => remote.addTrack(t));
      if (!ev.streams[0]) remote.addTrack(ev.track);
      set({ remoteStream: remote });
    };
    peer.onicecandidate = (ev) => {
      if (!ev.candidate) return;
      const c = ev.candidate.toJSON();
      const callId = get().callId;
      if (callId) socket.emit('call:ice', { callId, candidate: { candidate: c.candidate ?? '', sdpMid: c.sdpMid, sdpMLineIndex: c.sdpMLineIndex } });
      else pendingLocalIce.push(c);
    };
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === 'connected') set({ status: 'active', startedAt: get().startedAt ?? Date.now() });
      if (peer.connectionState === 'failed') get().hangup();
    };
    return peer;
  };

  const flushRemoteIce = async () => {
    if (!pc?.remoteDescription) return;
    for (const c of pendingRemoteIce) await pc.addIceCandidate(c).catch(() => undefined);
    pendingRemoteIce = [];
  };

  const startP2p = async (conversationId: string, video: boolean) => {
    const local = await getMedia(video);
    if (get().conversationId !== conversationId) {
      local.getTracks().forEach((t) => t.stop());
      return;
    }
    set({ localStream: local });
    pc = await createPeer();
    local.getTracks().forEach((t) => pc!.addTrack(t, local));
    // Always negotiate video, even in voice calls, so a screen share needs no renegotiation.
    if (local.getVideoTracks().length === 0) pc.addTransceiver('video', { direction: 'sendrecv' });
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    sounds.play('ringback', { loop: true });
    const { callId } = await emitWithAck<{ callId: string }>('call:invite', { conversationId, video, sdp: offer.sdp });
    set({ callId, peerCanShare: true });
    for (const c of pendingLocalIce) {
      socket.emit('call:ice', { callId, candidate: { candidate: c.candidate ?? '', sdpMid: c.sdpMid, sdpMLineIndex: c.sdpMLineIndex } });
    }
    pendingLocalIce = [];
  };

  const stopP2pShare = async () => {
    const { callId, localStream } = get();
    const sender = videoTransceiver()?.sender;
    const camera = localStream?.getVideoTracks()[0] ?? null;
    await sender?.replaceTrack(camera).catch(() => undefined);
    screenStream?.getTracks().forEach((t) => t.stop());
    screenStream = null;
    set({ sharing: false, localScreen: null, screenSharerId: null });
    if (callId) socket.emit('call:screen', { callId, active: false }, () => undefined);
  };

  const startP2pShare = async () => {
    const { callId } = get();
    const sender = videoTransceiver()?.sender;
    if (!callId || !sender) throw Object.assign(new Error('Screen sharing is not available in this call'), { code: 'SCREEN_SHARE_UNSUPPORTED' });
    const display = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
    const track = display.getVideoTracks()[0];
    if (!track) {
      display.getTracks().forEach((t) => t.stop());
      return;
    }
    try {
      // The server refuses when screen sharing is off in the org.
      await emitWithAck('call:screen', { callId, active: true });
    } catch (err) {
      display.getTracks().forEach((t) => t.stop());
      throw err;
    }
    if (get().callId !== callId) {
      display.getTracks().forEach((t) => t.stop());
      return;
    }
    track.contentHint = 'detail';
    await sender.replaceTrack(track);
    screenStream = display;
    track.addEventListener('ended', () => {
      if (screenStream === display) void stopP2pShare();
    });
    set({ sharing: true, localScreen: display, screenSharerId: myId() });
  };

  // ---------------------------------------------------------------- SFU ----

  const syncRoom = () => {
    const r = room;
    if (!r) return;
    const tiles = snapshot(r);
    const lp = r.localParticipant;
    const speakers = r.activeSpeakers.filter((p) => p !== lp);
    set({
      tiles,
      muted: !lp.isMicrophoneEnabled,
      cameraOff: !lp.isCameraEnabled,
      sharing: lp.isScreenShareEnabled,
      screenSharerId: tiles.find((t) => t.screenTrack)?.userId ?? null,
      activeSpeakerId: speakers[0]?.identity ?? (r.activeSpeakers[0]?.identity ?? null),
    });
  };

  const markConnected = () => {
    const { status, isGroup } = get();
    if (status === 'active') return;
    const remotes = room?.remoteParticipants.size ?? 0;
    if (isGroup || remotes > 0) {
      sounds.stop('ringback');
      set({ status: 'active', startedAt: get().startedAt ?? Date.now() });
    }
  };

  const wireRoom = (r: Room) => {
    const sync = () => {
      if (room === r) syncRoom();
    };
    r.on(LK!.RoomEvent.ParticipantConnected, () => {
      if (room !== r) return;
      markConnected();
      sync();
    })
      .on(LK!.RoomEvent.ParticipantDisconnected, () => {
        if (room !== r) return;
        sync();
        // A 1:1 call ends when the other side leaves.
        if (!get().isGroup && r.remoteParticipants.size === 0 && get().status === 'active') get().hangup();
      })
      .on(LK!.RoomEvent.TrackSubscribed, (track: RemoteTrack, pub) => {
        if (room !== r) return;
        if (track.kind === LK!.Track.Kind.Audio) {
          const el = track.attach();
          el.hidden = true;
          document.body.appendChild(el);
          audioEls.set(pub.trackSid, el);
        }
        sync();
      })
      .on(LK!.RoomEvent.TrackUnsubscribed, (track: RemoteTrack, pub) => {
        if (track.kind === LK!.Track.Kind.Audio) {
          track.detach().forEach((el) => el.remove());
          audioEls.get(pub.trackSid)?.remove();
          audioEls.delete(pub.trackSid);
        }
        sync();
      })
      .on(LK!.RoomEvent.TrackPublished, sync)
      .on(LK!.RoomEvent.TrackUnpublished, sync)
      .on(LK!.RoomEvent.TrackMuted, sync)
      .on(LK!.RoomEvent.TrackUnmuted, sync)
      .on(LK!.RoomEvent.LocalTrackPublished, sync)
      .on(LK!.RoomEvent.LocalTrackUnpublished, sync)
      .on(LK!.RoomEvent.ActiveSpeakersChanged, sync)
      .on(LK!.RoomEvent.Reconnected, sync)
      .on(LK!.RoomEvent.Disconnected, (reason?: DisconnectReason) => {
        if (room === r) cleanup(endReasonFor(reason));
      });
  };

  const connectSfu = async (info: CallJoinResponse) => {
    if (!info.sfu) throw Object.assign(new Error('Missing media server details'), { code: 'SFU_UNAVAILABLE' });
    pendingJoin = null;
    if (get().status !== 'outgoing') set({ status: 'connecting' });
    const { Room } = await loadLiveKit();
    const r = new Room({ adaptiveStream: true, dynacast: true });
    room = r;
    wireRoom(r);
    await r.connect(info.sfu.url, info.sfu.token);
    if (room !== r) {
      void r.disconnect();
      return;
    }
    await r.startAudio().catch(() => undefined);
    try {
      await r.localParticipant.setMicrophoneEnabled(true);
    } catch {
      /* no microphone or permission denied: listen only, the user can retry with the mic button */
    }
    if (info.video) await r.localParticipant.setCameraEnabled(true).catch(() => undefined);
    syncRoom();
    markConnected();
  };

  /** Continues after a call:start / call:join ack for the SFU path. */
  const enterSfu = async (info: CallJoinResponse, consented: boolean) => {
    set({
      mode: 'sfu',
      callId: info.callId,
      conversationId: info.conversationId,
      video: info.video,
      recorded: info.recorded,
      recording: info.recorded,
    });
    if (info.recorded && !consented) {
      // Show "This call is recorded" before publishing any media.
      sounds.stop('ringback');
      pendingJoin = info;
      set({ status: 'prejoin' });
      return;
    }
    await connectSfu(info);
  };

  return {
    status: 'idle',
    mode: null,
    callId: null,
    conversationId: null,
    peerUserId: null,
    isGroup: false,
    video: false,
    hostId: null,
    recorded: false,
    recording: false,
    localStream: null,
    remoteStream: null,
    localScreen: null,
    tiles: [],
    activeSpeakerId: null,
    participantIds: [],
    muted: false,
    cameraOff: false,
    sharing: false,
    screenSharerId: null,
    peerCanShare: false,
    startedAt: null,
    lastEnded: null,
    active: {},

    async start(conversationId, video, opts) {
      if (get().status !== 'idle') return;
      const { isGroup, peer } = conversationInfo(conversationId);
      set({ status: isGroup ? 'connecting' : 'outgoing', conversationId, peerUserId: peer, isGroup, video, hostId: myId() });
      let res: CallJoinResponse;
      try {
        res = await emitWithAck<CallJoinResponse>('call:start', { conversationId, video });
      } catch (err) {
        const e = err as AckError;
        if (e.code === 'CALL_IN_PROGRESS') {
          // Someone already started a call here: join it instead.
          let callId = existingCallId(e);
          if (!callId) {
            await get().loadActive();
            callId = get().active[conversationId]?.callId ?? null;
          }
          cleanup(null);
          if (callId) return get().join(callId, { consented: opts?.consented, conversationId });
          return fail(e);
        }
        // A server without call:start: 1:1 calls still work on the P2P path.
        if (e.code === 'TIMEOUT' && !isGroup) res = { callId: '', conversationId, mode: 'p2p', video, recorded: false, sfu: null };
        else return fail(e);
      }
      if (get().conversationId !== conversationId) {
        // Hung up while waiting: stop the ring the server may have started for a 1:1 call.
        if (res.callId && !isGroup) socket.emit('call:end', { callId: res.callId });
        return;
      }
      try {
        if (res.mode === 'p2p') {
          set({ mode: 'p2p' });
          await startP2p(conversationId, video);
        } else {
          if (!isGroup) sounds.play('ringback', { loop: true });
          await enterSfu(res, Boolean(opts?.consented));
        }
      } catch (err) {
        if (get().callId) socket.emit('call:end', { callId: get().callId! });
        fail(err);
      }
    },

    async join(callId, opts) {
      const s = get();
      if (s.status !== 'idle' && !(s.status === 'incoming' && s.callId === callId)) return;
      const known = Object.values(s.active).find((a) => a.callId === callId);
      const conversationId = opts?.conversationId ?? known?.conversationId ?? s.conversationId;
      const info = conversationId ? conversationInfo(conversationId) : { isGroup: true, peer: null };
      sounds.stop('ring');
      set({
        status: 'connecting',
        mode: 'sfu',
        callId,
        conversationId,
        isGroup: info.isGroup,
        peerUserId: info.peer ?? s.peerUserId,
        hostId: s.hostId ?? known?.startedBy ?? null,
      });
      try {
        const res = await emitWithAck<CallJoinResponse>('call:join', { callId });
        if (get().callId !== callId) return;
        set({ isGroup: conversationInfo(res.conversationId).isGroup || info.isGroup });
        await enterSfu(res, Boolean(opts?.consented));
      } catch (err) {
        fail(err);
      }
    },

    async confirmJoin() {
      const info = pendingJoin;
      if (get().status !== 'prejoin' || !info) return;
      try {
        if (!get().isGroup && get().hostId === myId()) sounds.play('ringback', { loop: true });
        set({ status: get().hostId === myId() && !get().isGroup ? 'outgoing' : 'connecting' });
        await connectSfu(info);
      } catch (err) {
        fail(err);
      }
    },

    async accept() {
      const { callId, video, status, mode } = get();
      if (!callId || status !== 'incoming') return;
      sounds.stop('ring');
      if (mode === 'sfu') {
        // Accepting is consent only if the incoming screen showed the recording notice;
        // otherwise a recorded join response still goes through the pre-join notice.
        return get().join(callId, { consented: get().recorded, conversationId: get().conversationId ?? undefined });
      }
      if (!remoteOffer) return;
      set({ status: 'connecting' });
      try {
        const local = await getMedia(video);
        set({ localStream: local });
        pc = await createPeer();
        local.getTracks().forEach((t) => pc!.addTrack(t, local));
        await pc.setRemoteDescription({ type: 'offer', sdp: remoteOffer });
        // New callers always offer video; make our side sendable for replaceTrack screen sharing.
        const vt = videoTransceiver();
        const peerCanShare = /^m=video /m.test(remoteOffer) && Boolean(vt);
        if (vt && vt.direction !== 'sendrecv') vt.direction = 'sendrecv';
        set({ peerCanShare });
        await flushRemoteIce();
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await emitWithAck('call:answer', { callId, sdp: answer.sdp });
        set({ startedAt: Date.now() });
      } catch (err) {
        socket.emit('call:end', { callId });
        cleanup('error', (err as Error).message);
      }
    },

    reject() {
      const { callId } = get();
      if (callId) socket.emit('call:reject', { callId });
      cleanup(null);
    },

    hangup() {
      const { callId } = get();
      // P2P and 1:1 SFU: ends the call. Group SFU: leaves it (the call ends when the room empties).
      if (callId) socket.emit('call:end', { callId });
      cleanup('ended');
    },

    async toggleMic() {
      if (room) {
        const lp = room.localParticipant;
        await lp.setMicrophoneEnabled(!lp.isMicrophoneEnabled);
        syncRoom();
        return;
      }
      const muted = !get().muted;
      get().localStream?.getAudioTracks().forEach((t) => (t.enabled = !muted));
      set({ muted });
    },

    async toggleCam() {
      if (room) {
        const lp = room.localParticipant;
        await lp.setCameraEnabled(!lp.isCameraEnabled);
        syncRoom();
        return;
      }
      const cameraOff = !get().cameraOff;
      get().localStream?.getVideoTracks().forEach((t) => (t.enabled = !cameraOff));
      set({ cameraOff });
    },

    async toggleScreen() {
      if (room) {
        const lp = room.localParticipant;
        const enable = !lp.isScreenShareEnabled;
        try {
          await lp.setScreenShareEnabled(enable, enable ? { audio: true, selfBrowserSurface: 'exclude', contentHint: 'detail' } : undefined);
        } finally {
          syncRoom();
        }
        return;
      }
      if (get().mode !== 'p2p' || get().status !== 'active') return;
      if (get().sharing) await stopP2pShare();
      else await startP2pShare();
    },

    async muteParticipant(userId, kind) {
      const { callId } = get();
      if (callId) await emitWithAck('call:mute', { callId, userId, kind });
    },

    async removeParticipant(userId) {
      const { callId } = get();
      if (callId) await emitWithAck('call:remove', { callId, userId });
    },

    async endForAll() {
      const { callId } = get();
      if (!callId) return;
      await emitWithAck('call:end-all', { callId });
      cleanup('ended');
    },

    async loadActive() {
      try {
        const list = await api<ActiveCallDto[]>('/calls/active');
        const active: Record<string, ActiveCallInfo> = {};
        for (const c of list) active[c.conversationId] = { ...c };
        set({ active });
      } catch {
        /* older server or offline: no banner */
      }
    },

    onIncoming(e) {
      const s = get();
      if (s.callId === e.callId) return; // already joined from the banner
      if (s.status !== 'idle') {
        // Already busy on this device: decline politely.
        socket.emit('call:reject', { callId: e.callId });
        return;
      }
      const mode = e.mode ?? 'p2p';
      const { isGroup } = conversationInfo(e.conversationId);
      remoteOffer = mode === 'p2p' ? e.sdp : null;
      pendingRemoteIce = [];
      set({
        status: 'incoming',
        mode,
        callId: e.callId,
        conversationId: e.conversationId,
        peerUserId: isGroup ? null : e.fromUserId,
        isGroup,
        hostId: e.fromUserId,
        video: e.video,
        recorded: Boolean(e.recorded),
        recording: Boolean(e.recorded),
      });
      sounds.play('ring', { loop: true });
    },

    async onAnswered(e) {
      if (e.callId !== get().callId || !pc) return;
      sounds.stop('ringback');
      set({ status: 'connecting', startedAt: Date.now() });
      await pc.setRemoteDescription({ type: 'answer', sdp: e.sdp });
      await flushRemoteIce();
    },

    async onIce(e) {
      if (e.callId !== get().callId) return;
      if (pc?.remoteDescription) await pc.addIceCandidate(e.candidate).catch(() => undefined);
      else pendingRemoteIce.push(e.candidate);
    },

    onEnded(e) {
      const active = { ...get().active };
      let changed = false;
      for (const [cid, a] of Object.entries(active)) {
        if (a.callId === e.callId || cid === e.conversationId) {
          delete active[cid];
          changed = true;
        }
      }
      if (changed) set({ active });
      if (e.callId !== get().callId) return;
      cleanup(e.reason);
    },

    onStarted(e) {
      set({
        active: {
          ...get().active,
          [e.conversationId]: {
            callId: e.callId,
            conversationId: e.conversationId,
            startedBy: e.startedBy,
            video: e.video,
            recorded: e.recorded,
            participantIds: get().active[e.conversationId]?.participantIds ?? [],
            screenSharerId: null,
          },
        },
      });
    },

    onParticipants(e) {
      const prev = get().active[e.conversationId];
      set({
        active: {
          ...get().active,
          [e.conversationId]: prev
            ? { ...prev, callId: e.callId, participantIds: e.participantIds }
            : {
                callId: e.callId,
                conversationId: e.conversationId,
                startedBy: '',
                video: false,
                recorded: false,
                participantIds: e.participantIds,
                screenSharerId: null,
              },
        },
        ...(get().callId === e.callId ? { participantIds: e.participantIds } : {}),
      });
    },

    onRecording(e) {
      if (e.callId === get().callId) set({ recording: e.active, recorded: get().recorded || e.active });
      const entry = Object.values(get().active).find((a) => a.callId === e.callId);
      if (entry && e.active) set({ active: { ...get().active, [entry.conversationId]: { ...entry, recorded: true } } });
    },

    onScreen(e) {
      const entry = Object.values(get().active).find((a) => a.callId === e.callId);
      if (entry) {
        const screenSharerId = e.active ? e.userId : entry.screenSharerId === e.userId ? null : entry.screenSharerId;
        set({ active: { ...get().active, [entry.conversationId]: { ...entry, screenSharerId } } });
      }
      if (e.callId !== get().callId) return;
      if (get().mode === 'sfu') {
        syncRoom();
        return;
      }
      if (e.userId === myId()) return;
      set({ screenSharerId: e.active ? e.userId : get().screenSharerId === e.userId ? null : get().screenSharerId });
    },
  };
});
