// Chromium's synthetic hardware can disappear on Windows. captureStream feeds
// an actual video element without requesting hardware or using a recorded face.
export async function fakeMedia(page, mode) {
  await page.addInitScript((initial) => {
    const state = { mode: initial, requests: 0, closed: 0, sends: 0, tracks: [] };
    window.mediaTest = state;
    function makeStream() {
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = 270;
      const ctx = canvas.getContext('2d');
      const video = canvas.captureStream(20);
      const [track] = video.getVideoTracks();
      state.tracks.push(track);
      let n = 0;
      function frame() {
        if (track.readyState !== 'live') return;
        ctx.fillStyle = '#090b25';
        ctx.fillRect(0, 0, 480, 270);
        ctx.fillStyle = '#805422';
        ctx.fillRect((n++ * 4) % 480, 120, 40, 28);
        requestAnimationFrame(frame);
      }
      frame();
      return video;
    }
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      configurable: true,
      value: async (constraints) => {
        state.requests++;
        state.constraints = constraints;
        if (state.mode === 'denied') throw new DOMException('Permission denied', 'NotAllowedError');
        if (state.mode === 'missing') throw new DOMException('No camera', 'NotFoundError');
        if (state.mode === 'late')
          return new Promise((resolve) => {
            state.grant = () => resolve(makeStream());
          });
        return makeStream();
      },
    });

    if (initial === 'real') return;
    window.HAND_CONNECTIONS = Array.from({ length: 20 }, (_, i) => [i, i + 1]);
    window.Hands = class {
      constructor({ locateFile }) {
        if (state.mode === 'broken') throw new Error('Missing graph');
        state.modelURL = locateFile('hands.binarypb');
      }
      setOptions(options) {
        state.options = options;
      }
      onResults(callback) {
        state.deliver = callback;
      }
      async send({ image }) {
        state.sends++;
        if (state.mode === 'hang') return new Promise(() => {});
        if (state.mode === 'crash') throw new Error('Frame rejected');
        if (!this.ready && image.videoWidth > 0) {
          this.ready = true;
          state.deliver({ multiHandLandmarks: [] });
        }
      }
      async close() {
        state.closed++;
      }
    };
  }, mode);
}

export function sendHands(page, positions) {
  return page.evaluate((positions) => {
    const multiHandLandmarks = positions.map(([x, y, ratio]) => {
      const p = Array.from({ length: 21 }, (_, i) => ({ x: 1 - x + i * 0.003, y: y + i * 0.003 }));
      p[0] = { x: 1 - x, y: y + 0.24 };
      p[9] = { x: 1 - x, y: y + 0.04 };
      p[8] = { x: 1 - x, y };
      p[4] = { x: 1 - x, y: y + ratio * 0.2 };
      return p;
    });
    window.mediaTest.deliver({
      multiHandLandmarks,
      multiHandedness: positions.map(([, , , label]) => ({ label })),
    });
  }, positions);
}
