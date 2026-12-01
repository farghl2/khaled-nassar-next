import { Media } from "../../domain/media";
import { buildMediaUrls } from "../media-mapper";

const audio = (processed: { processedKey: string | null; peaksKey: string | null }) => {
  const media = Media.create({
    id: "aud-1", kind: "audio", bucket: "public", originalKey: "originals/aud-1/voice-note.m4a", originalFileName: "voice-note.m4a",
    mimeType: "audio/mp4", bytes: 1000, uploadedBy: "user-1", details: {}, now: new Date("2026-12-01T10:00:00Z"),
  });
  media.markReady({ durationSeconds: 30, ...processed }, new Date("2026-12-01T10:00:05Z"));
  return media;
};

describe("buildMediaUrls: audio", () => {
  it("plays the processed MP3 and its waveform when the worker made them", () => {
    expect(buildMediaUrls(audio({ processedKey: "audio/aud-1/audio.mp3", peaksKey: "audio/aud-1/peaks.json" }), "https://media.example")).toEqual({
      original: "https://media.example/originals/aud-1/voice-note.m4a",
      audio: "https://media.example/audio/aud-1/audio.mp3",
      peaks: "https://media.example/audio/aud-1/peaks.json",
    });
  });

  it("plays the original file when it wasn't processed (no worker yet)", () => {
    expect(buildMediaUrls(audio({ processedKey: null, peaksKey: null }), "https://media.example")).toEqual({
      original: "https://media.example/originals/aud-1/voice-note.m4a",
      audio: "https://media.example/originals/aud-1/voice-note.m4a",
    });
  });
});
