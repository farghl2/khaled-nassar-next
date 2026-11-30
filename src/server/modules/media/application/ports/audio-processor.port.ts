export interface AudioProcessingResult {
  mp3: Uint8Array;
  durationSeconds: number;
  peaks: number[];
}

/** Transcodes uploaded audio into normalised mono 64 kbps MP3 with duration and waveform peaks. */
export interface AudioProcessor {
  process(input: Uint8Array): Promise<AudioProcessingResult>;
}
