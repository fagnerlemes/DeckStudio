import { expect, it } from "vitest";
import { selectMediaSession, sourceName, type MediaSession } from "./devices";
const session = (id: string): MediaSession => ({
  id,
  title: id,
  artist: "",
  playing: true,
  canNext: true,
  canPrevious: true,
  canToggle: true,
  position: 0,
  duration: 100,
});
it("Spotify preference finds its real session and never controls another player when absent", () => {
  const spotify = session("SpotifyAB.SpotifyMusic_test!Spotify");
  const youtube = session("music.youtube.com");
  expect(
    selectMediaSession(
      { current: youtube.id, sessions: [youtube, spotify] },
      "prefer:spotify",
      null,
    ),
  ).toBe(spotify);
  expect(
    selectMediaSession(
      { current: youtube.id, sessions: [youtube] },
      "prefer:spotify",
      null,
    ),
  ).toBeUndefined();
  expect(sourceName(spotify.id)).toBe("Spotify");
});
it("automatic mode retains the selected music session when another video takes Windows focus", () => {
  const youtube = session("music.youtube.com"),
    video = session("msedge.exe");
  expect(
    selectMediaSession(
      { current: video.id, sessions: [video, youtube] },
      null,
      youtube.id,
    ),
  ).toBe(youtube);
  expect(
    selectMediaSession(
      { current: video.id, sessions: [video, youtube] },
      "prefer:youtube",
      null,
    ),
  ).toBe(youtube);
});
