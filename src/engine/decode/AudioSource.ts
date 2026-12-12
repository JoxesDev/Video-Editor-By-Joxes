// SPDX-License-Identifier: GPL-3.0-or-later
import { ALL_FORMATS, AudioBufferSink, BlobSource, Input } from 'mediabunny';
import { computeWaveform, UnsupportedMediaError, WAVEFORM_RATE } from './VideoSource';

export interface AudioInfo {
  duration: number;
  codec: string | null;
  sampleRate: number;
  channels: number;
}

/** Archivo de audio (música, efectos, voz): MP3, M4A/AAC, WAV, OGG, FLAC… */
export class AudioSource {
  private constructor(
    private readonly input: Input,
    readonly info: AudioInfo,
    readonly audio: AudioBufferSink,
  ) {}

  static async open(file: Blob): Promise<AudioSource> {
    const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
    let track;
    try {
      track = await input.getPrimaryAudioTrack();
    } catch {
      throw new UnsupportedMediaError('Formato de audio no soportado.');
    }
    if (!track) throw new UnsupportedMediaError('El archivo no tiene audio.');
    if (!(await track.canDecode())) {
      throw new UnsupportedMediaError(`El navegador no puede decodificar el audio "${track.codec}".`);
    }
    const info: AudioInfo = {
      duration: await input.computeDuration(),
      codec: track.codec,
      sampleRate: track.sampleRate,
      channels: track.numberOfChannels,
    };
    return new AudioSource(input, info, new AudioBufferSink(track));
  }

  waveform(perSecond = WAVEFORM_RATE): Promise<Float32Array> {
    return computeWaveform(this.audio, this.info.duration, perSecond);
  }

  dispose(): void {
    this.input.dispose();
  }
}
