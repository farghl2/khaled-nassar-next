import { parseBuffer } from "music-metadata";
import type { AudioProcessingResult, AudioProcessor, AudioProcessorInput } from "../application/ports/audio-processor.port";

/**
 * Audio without ffmpeg (Vercel): reads the duration and keeps the original for readers. Normalising
 * loudness, MP3 conversion and the waveform come with the worker. From only part of a file the
 * duration would be wrong, so it is left empty; the audio player reads it from the file itself.
 */
export class MusicMetadataAudioReader implements AudioProcessor {
  readonly reads = "head";

  async process({ bytes, totalBytes, mimeType }: AudioProcessorInput): Promise<AudioProcessingResult> {
    let durationSeconds: number | null = null;
    if (bytes.byteLength < totalBytes) return { transcoded: null, durationSeconds, peaks: null };
    try {
      const { format } = await parseBuffer(bytes, { mimeType, size: totalBytes }, { duration: false, skipCovers: true });
      if (typeof format.duration === "number" && Number.isFinite(format.duration) && format.duration > 0) {
        durationSeconds = Math.round(format.duration * 100) / 100;
      }
    } catch {
      // Unknown layout: the file is still a valid upload (its type was checked), just without a duration.
    }
    return { transcoded: null, durationSeconds, peaks: null };
  }
}
