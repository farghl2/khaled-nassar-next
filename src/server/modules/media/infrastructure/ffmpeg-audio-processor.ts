import { execFile as execFileCb } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import type { AudioProcessingResult, AudioProcessor, AudioProcessorInput } from "../application/ports/audio-processor.port";

const execFile = promisify(execFileCb);
const PEAK_BUCKETS = 64;

function computePeaks(pcmBytes: Uint8Array, buckets: number): number[] {
  const sampleCount = Math.floor(pcmBytes.byteLength / 4);
  if (sampleCount === 0) return [];

  const view = new DataView(pcmBytes.buffer, pcmBytes.byteOffset, sampleCount * 4);
  const bucketSize = Math.max(1, Math.floor(sampleCount / buckets));
  const rawPeaks: number[] = [];

  for (let i = 0; i < buckets; i++) {
    const start = i * bucketSize;
    if (start >= sampleCount) break;
    const end = Math.min(sampleCount, start + bucketSize);
    let maxAbs = 0;
    for (let j = start; j < end; j++) {
      const sample = Math.abs(view.getFloat32(j * 4, true));
      if (sample > maxAbs) maxAbs = sample;
    }
    rawPeaks.push(maxAbs);
  }

  const globalMax = Math.max(...rawPeaks, 0.0001);
  return rawPeaks.map((v) => Math.round((Math.min(1, v / globalMax)) * 1000) / 1000);
}

/** ffmpeg/ffprobe AudioProcessor: normalises audio to mono 64 kbps MP3 and extracts duration + waveform peaks. */
export class FfmpegAudioProcessor implements AudioProcessor {
  readonly reads = "whole-file";

  constructor(
    private readonly ffmpegBin = "ffmpeg",
    private readonly ffprobeBin = "ffprobe",
  ) {}

  async process({ bytes: input }: AudioProcessorInput): Promise<AudioProcessingResult> {
    const dir = await mkdtemp(path.join(os.tmpdir(), "media-audio-"));
    const inputPath = path.join(dir, "input");
    const outputPath = path.join(dir, "output.mp3");
    const pcmPath = path.join(dir, "peaks.f32le");

    try {
      await writeFile(inputPath, input);

      await execFile(this.ffmpegBin, [
        "-y",
        "-i",
        inputPath,
        "-af",
        "loudnorm",
        "-ac",
        "1",
        "-b:a",
        "64k",
        "-f",
        "mp3",
        outputPath,
      ]);

      const { stdout: durationOut } = await execFile(this.ffprobeBin, [
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        outputPath,
      ]);
      const parsedDuration = Number.parseFloat(durationOut.trim());
      const durationSeconds = Number.isFinite(parsedDuration) ? Math.round(parsedDuration * 100) / 100 : 0;

      await execFile(this.ffmpegBin, [
        "-y",
        "-i",
        outputPath,
        "-ac",
        "1",
        "-ar",
        "8000",
        "-f",
        "f32le",
        pcmPath,
      ]);

      const [mp3Buf, pcmBuf] = await Promise.all([readFile(outputPath), readFile(pcmPath)]);
      const peaks = computePeaks(new Uint8Array(pcmBuf.buffer, pcmBuf.byteOffset, pcmBuf.byteLength), PEAK_BUCKETS);

      return {
        transcoded: { bytes: new Uint8Array(mp3Buf.buffer, mp3Buf.byteOffset, mp3Buf.byteLength), contentType: "audio/mpeg" },
        durationSeconds,
        peaks,
      };
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }
}
