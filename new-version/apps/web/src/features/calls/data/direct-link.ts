import {
  CandidateQueue,
  toCandidate,
  type Candidate,
} from "../domain/candidates";
import { MediaProblem } from "../domain/media-problem";
import { readStatistics, type StatisticsEntry } from "../domain/statistics";
import type { Source } from "../domain/call";
import type { CallLink, LinkEvents } from "./call-link";
import { pictureOf } from "./picture";

const LOOK_EVERY_MS = 500;
/** So many looks without a new picture, and the camera there is off. */
const LOOKS_WITHOUT_PICTURE = 4;

/** What a direct connection needs to begin. */
export interface DirectOptions {
  me: string;
  other: string;
  iceServers: RTCIceServer[];
  /** What is sent from the start. */
  tracks: (source: Source) => MediaStreamTrack | undefined;
  onCandidate: (candidate: Candidate) => void;
  events: LinkEvents;
}

/** A connection from this browser to the other person's. */
export interface DirectLink extends CallLink {
  offer: () => Promise<string>;
  answer: (offer: string) => Promise<string>;
  takeAnswer: (answer: string) => Promise<void>;
  takeCandidate: (candidate: Candidate) => void;
  /** The other side knows the call now, so that it can take candidates. */
  sendCandidates: () => void;
}

/**
 * Opens a direct connection. It always has a place for a picture, so that a camera or a screen can come later without a new
 * offer, for which the contract has no message. Nothing of it is logged: an offer has the addresses of the person.
 */
export function openDirectLink(options: DirectOptions): DirectLink {
  return new DirectPeer(options);
}

class DirectPeer implements DirectLink {
  readonly #peer: RTCPeerConnection;
  readonly #tracks: DirectOptions["tracks"];
  readonly #outgoing: CandidateQueue;
  readonly #incoming: CandidateQueue;
  readonly #stopWatching: () => void;
  #audio: RTCRtpSender | undefined;
  #video: RTCRtpSender | undefined;

  constructor(options: DirectOptions) {
    const { iceServers, onCandidate, events, tracks } = options;
    const peer = new RTCPeerConnection({
      iceServers,
      bundlePolicy: "max-bundle",
    });
    this.#peer = peer;
    this.#tracks = tracks;
    this.#outgoing = new CandidateQueue(onCandidate);
    this.#incoming = new CandidateQueue((candidate) => {
      // One that this browser can't use is no reason to end the call.
      peer.addIceCandidate(candidate).catch(() => undefined);
    });
    peer.onicecandidate = ({ candidate }) => {
      if (candidate) this.#outgoing.add(toCandidate(candidate.toJSON()));
    };
    followState(peer, events);
    this.#stopWatching = watch(peer, options);
  }

  async offer(): Promise<string> {
    const { sound, picture } = this.#mine();
    this.#audio = this.#peer.addTransceiver(sound ?? "audio").sender;
    this.#video = this.#peer.addTransceiver(picture ?? "video").sender;
    await this.#peer.setLocalDescription();
    return descriptionOf(this.#peer);
  }

  async answer(offer: string): Promise<string> {
    await this.#peer.setRemoteDescription({ type: "offer", sdp: offer });
    for (const transceiver of this.#peer.getTransceivers()) {
      const isSound = transceiver.receiver.track.kind === "audio";
      const { sound, picture } = this.#mine();
      transceiver.direction = "sendrecv";
      if (isSound) this.#audio = transceiver.sender;
      else this.#video = transceiver.sender;
      await transceiver.sender.replaceTrack(isSound ? sound : picture);
    }
    await this.#peer.setLocalDescription();
    this.#incoming.open();
    return descriptionOf(this.#peer);
  }

  async takeAnswer(answer: string): Promise<void> {
    await this.#peer.setRemoteDescription({ type: "answer", sdp: answer });
    this.#incoming.open();
  }

  takeCandidate(candidate: Candidate): void {
    this.#incoming.add(candidate);
  }

  sendCandidates(): void {
    this.#outgoing.open();
  }

  async send(
    source: Source,
    track: MediaStreamTrack | undefined,
  ): Promise<void> {
    const isSound = source === "MICROPHONE";
    const sender = isSound ? this.#audio : this.#video;
    // An app that called without a place for pictures.
    if (!sender && track) throw new MediaProblem(source, "UNSUPPORTED");
    // After a screen, the camera is there again.
    await sender?.replaceTrack(
      isSound ? (track ?? null) : this.#mine().picture,
    );
  }

  setMicrophone(isOn: boolean): Promise<void> {
    const { sound } = this.#mine();
    if (sound) sound.enabled = isOn;
    return Promise.resolve();
  }

  end(): void {
    this.#stopWatching();
    this.#peer.onicecandidate = null;
    this.#peer.onconnectionstatechange = null;
    this.#peer.ontrack = null;
    this.#peer.close();
  }

  /** There is one place for a picture, and a screen goes before the camera. */
  #mine() {
    return {
      sound: this.#tracks("MICROPHONE") ?? null,
      picture: this.#tracks("SCREEN") ?? this.#tracks("CAMERA") ?? null,
    };
  }
}

function descriptionOf(peer: RTCPeerConnection): string {
  return peer.localDescription?.sdp ?? "";
}

function followState(peer: RTCPeerConnection, events: LinkEvents): void {
  peer.onconnectionstatechange = () => {
    if (peer.connectionState === "connected") events.onConnected();
    if (peer.connectionState === "disconnected") events.onInterrupted();
    if (peer.connectionState === "failed")
      events.onEnded({ kind: "over", reason: "FAILED" });
  };
}

/** Plays what arrives, and looks at the statistics: nobody else says that a camera went off, or who speaks. */
function watch(
  peer: RTCPeerConnection,
  { me, other, events }: DirectOptions,
): () => void {
  let video: MediaStreamTrack | undefined;
  let frames = 0;
  let looksWithout = LOOKS_WITHOUT_PICTURE;
  let isShown = false;

  peer.ontrack = ({ track }) => {
    if (track.kind === "audio") events.onSound(other, track);
    else video = track;
  };
  const show = (isThere: boolean) => {
    if (isThere === isShown || !video) return;
    isShown = isThere;
    events.onOther(other, isThere ? { camera: pictureOf(video) } : {});
  };
  const look = async () => {
    const entries: StatisticsEntry[] = [];
    (await peer.getStats()).forEach((entry: StatisticsEntry) => {
      entries.push(entry);
    });
    const heard = readStatistics(entries);
    looksWithout = heard.frames > frames ? 0 : looksWithout + 1;
    frames = heard.frames;
    show(looksWithout < LOOKS_WITHOUT_PICTURE);
    events.onSpeaking([
      ...(heard.iSpeak ? [me] : []),
      ...(heard.otherSpeaks ? [other] : []),
    ]);
  };
  const timer = setInterval(() => {
    if (peer.connectionState === "connected")
      void look().catch(() => undefined);
  }, LOOK_EVERY_MS);
  return () => {
    clearInterval(timer);
  };
}
