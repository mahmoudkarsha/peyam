import { create } from 'zustand';
import type { CallEndedEvent, CallIncomingEvent, TurnCredentials } from '@messenger/shared';
import { api } from '@/lib/api';
import { emitWithAck, socket } from '@/lib/socket';
import { sounds } from '@/lib/sounds';

export type CallStatus = 'idle' | 'outgoing' | 'incoming' | 'connecting' | 'active';

interface CallState {
  status: CallStatus;
  callId: string | null;
  conversationId: string | null;
  peerUserId: string | null;
  video: boolean;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  muted: boolean;
  cameraOff: boolean;
  startedAt: number | null;
  lastEnded: { reason: CallEndedEvent['reason'] | 'error'; at: number; message?: string } | null;

  start(conversationId: string, peerUserId: string, video: boolean): Promise<void>;
  accept(): Promise<void>;
  reject(): void;
  hangup(): void;
  toggleMute(): void;
  toggleCamera(): void;

  onIncoming(e: CallIncomingEvent): void;
  onAnswered(e: { callId: string; sdp: string }): Promise<void>;
  onIce(e: { callId: string; candidate: RTCIceCandidateInit }): Promise<void>;
  onEnded(e: CallEndedEvent): void;
}

// Non-serializable WebRTC objects live outside the store.
let pc: RTCPeerConnection | null = null;
let remoteOffer: string | null = null;
let pendingLocalIce: RTCIceCandidateInit[] = [];
let pendingRemoteIce: RTCIceCandidateInit[] = [];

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

export const useCall = create<CallState>((set, get) => {
  const cleanup = (reason: CallEndedEvent['reason'] | 'error' | null, message?: string) => {
    sounds.stop('ring');
    sounds.stop('ringback');
    pc?.close();
    pc = null;
    remoteOffer = null;
    pendingLocalIce = [];
    pendingRemoteIce = [];
    get().localStream?.getTracks().forEach((t) => t.stop());
    set({
      status: 'idle',
      callId: null,
      conversationId: null,
      peerUserId: null,
      localStream: null,
      remoteStream: null,
      muted: false,
      cameraOff: false,
      startedAt: null,
      lastEnded: reason ? { reason, at: Date.now(), message } : get().lastEnded,
    });
  };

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

  return {
    status: 'idle',
    callId: null,
    conversationId: null,
    peerUserId: null,
    video: false,
    localStream: null,
    remoteStream: null,
    muted: false,
    cameraOff: false,
    startedAt: null,
    lastEnded: null,

    async start(conversationId, peerUserId, video) {
      if (get().status !== 'idle') return;
      set({ status: 'outgoing', conversationId, peerUserId, video });
      try {
        const local = await getMedia(video);
        set({ localStream: local });
        pc = await createPeer();
        local.getTracks().forEach((t) => pc!.addTrack(t, local));
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        sounds.play('ringback', { loop: true });
        const { callId } = await emitWithAck<{ callId: string }>('call:invite', { conversationId, video, sdp: offer.sdp });
        set({ callId });
        for (const c of pendingLocalIce) {
          socket.emit('call:ice', { callId, candidate: { candidate: c.candidate ?? '', sdpMid: c.sdpMid, sdpMLineIndex: c.sdpMLineIndex } });
        }
        pendingLocalIce = [];
      } catch (err) {
        const e = err as Error & { code?: string };
        cleanup(e.code === 'BUSY' ? 'busy' : 'error', e.message);
      }
    },

    async accept() {
      const { callId, video, status } = get();
      if (!callId || status !== 'incoming' || !remoteOffer) return;
      sounds.stop('ring');
      set({ status: 'connecting' });
      try {
        const local = await getMedia(video);
        set({ localStream: local });
        pc = await createPeer();
        local.getTracks().forEach((t) => pc!.addTrack(t, local));
        await pc.setRemoteDescription({ type: 'offer', sdp: remoteOffer });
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
      if (callId) socket.emit('call:end', { callId });
      cleanup('ended');
    },

    toggleMute() {
      const muted = !get().muted;
      get().localStream?.getAudioTracks().forEach((t) => (t.enabled = !muted));
      set({ muted });
    },

    toggleCamera() {
      const cameraOff = !get().cameraOff;
      get().localStream?.getVideoTracks().forEach((t) => (t.enabled = !cameraOff));
      set({ cameraOff });
    },

    onIncoming(e) {
      if (get().status !== 'idle') {
        // Already busy on this device: decline politely.
        socket.emit('call:reject', { callId: e.callId });
        return;
      }
      remoteOffer = e.sdp;
      pendingRemoteIce = [];
      set({ status: 'incoming', callId: e.callId, conversationId: e.conversationId, peerUserId: e.fromUserId, video: e.video });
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
      if (e.callId !== get().callId) return;
      cleanup(e.reason);
    },
  };
});
