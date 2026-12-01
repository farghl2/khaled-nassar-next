export interface AudioProcessingResult {
  /** A new file to publish (normalised MP3), or null to publish the original as uploaded. */
  transcoded: { bytes: Uint8Array; contentType: string } | null;
  durationSeconds: number | null;
  /** Waveform for the player, or null when not computed. */
  peaks: number[] | null;
}

export type AudioProcessorInput = {
  /** The whole file, or only its first part when `reads` is "head". */
  bytes: Uint8Array;
  totalBytes: number;
  mimeType: string;
};

/**
 * Prepares uploaded audio for readers. Two kinds exist:
 * - "whole-file": transcodes with ffmpeg on the worker (normalised mono 64 kbps MP3, waveform);
 * - "head": reads the duration from the first part of the file, keeping the original (Vercel, no ffmpeg).
 */
export interface AudioProcessor {
  readonly reads: "whole-file" | "head";
  process(input: AudioProcessorInput): Promise<AudioProcessingResult>;
}
