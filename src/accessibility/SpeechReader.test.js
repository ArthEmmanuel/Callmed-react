import assert from "node:assert/strict";
import test from "node:test";

const utterances = [];
let cancelCount = 0;
let pauseCount = 0;
let resumeCount = 0;

class FakeUtterance {
  constructor(text) {
    this.text = text;
  }
}

globalThis.window = {
  SpeechSynthesisUtterance: FakeUtterance,
  addEventListener() {},
  speechSynthesis: {
    cancel() {
      cancelCount += 1;
    },
    getVoices: () => [],
    pause() {
      pauseCount += 1;
    },
    resume() {
      resumeCount += 1;
    },
    speak(utterance) {
      utterances.push(utterance);
    },
  },
};

const { speechReader } = await import("./SpeechReader.js?test=speech-reader");

test("pause, resume and stop update playback state and cancel speech", () => {
  utterances.length = 0;
  const started = speechReader.start("Texto para leitura.");
  assert.equal(started, true);
  assert.equal(speechReader.snapshot().state, "starting");

  utterances.at(-1).onstart();
  assert.equal(speechReader.snapshot().state, "speaking");
  assert.equal(speechReader.pause(), true);
  assert.equal(speechReader.snapshot().state, "paused");
  assert.equal(pauseCount > 0, true);
  assert.equal(speechReader.resume(), true);
  assert.equal(speechReader.snapshot().state, "speaking");
  assert.equal(resumeCount > 0, true);

  const previousCancelCount = cancelCount;
  speechReader.stop();
  assert.equal(speechReader.snapshot().state, "off");
  assert.equal(cancelCount, previousCancelCount + 1);
});

test("stopping playback prevents queued text from starting later", () => {
  utterances.length = 0;
  const started = speechReader.start("palavra ".repeat(120));
  assert.equal(started, true);
  assert.equal(utterances.length, 1);
  const firstUtterance = utterances[0];

  speechReader.stop();
  firstUtterance.onend();

  assert.equal(utterances.length, 1);
  assert.equal(speechReader.snapshot().state, "off");
});
