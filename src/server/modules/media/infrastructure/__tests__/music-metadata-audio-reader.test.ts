import { MusicMetadataAudioReader } from "../music-metadata-audio-reader";

/** A real WAV file built in memory: 16-bit mono PCM at 8 kHz, silent. */
function wav(seconds: number): Uint8Array {
  const sampleRate = 8_000;
  const dataBytes = seconds * sampleRate * 2;
  const buffer = Buffer.alloc(44 + dataBytes);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataBytes, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataBytes, 40);
  return new Uint8Array(buffer);
}

describe("MusicMetadataAudioReader (audio on Vercel, without ffmpeg)", () => {
  const reader = new MusicMetadataAudioReader();

  it("only needs the first part of the file", () => {
    expect(reader.reads).toBe("head");
  });

  it("reads the duration and keeps the original file", async () => {
    const file = wav(3);
    const result = await reader.process({ bytes: file, totalBytes: file.byteLength, mimeType: "audio/wav" });
    expect(result).toEqual({ transcoded: null, durationSeconds: 3, peaks: null });
  });

  it("gives no duration for part of a file, rather than a wrong one (the player reads it from the file)", async () => {
    const file = wav(20);
    const head = file.subarray(0, 16_000);
    const result = await reader.process({ bytes: head, totalBytes: file.byteLength, mimeType: "audio/wav" });
    expect(result.durationSeconds).toBeNull();
  });

  it("returns no duration, rather than failing, when it can't tell", async () => {
    const result = await reader.process({ bytes: new Uint8Array([0x49, 0x44, 0x33, 0x03, 0, 0, 0, 0]), totalBytes: 8, mimeType: "audio/mpeg" });
    expect(result).toEqual({ transcoded: null, durationSeconds: null, peaks: null });
  });
});
