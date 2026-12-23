const modelURL = new URL('../../mediapipe/', import.meta.url);

function loadHands() {
  if (window.Hands) return Promise.resolve(window.Hands);
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.onload = () => (window.Hands ? resolve(window.Hands) : reject(new Error('Hands')));
    script.onerror = () => reject(new Error('hands.js'));
    script.src = new URL('hands.js', modelURL).href;
    document.head.append(script);
  });
}

function release(stream) {
  stream?.getTracks().forEach((track) => track.stop());
}

export const CAMERA_ERRORS = {
  unavailable: [
    '当前浏览器无法使用摄像头',
    '请使用支持摄像头的浏览器，通过 localhost 或 HTTPS 打开。',
  ],
  denied: ['未获得摄像头权限', '请在浏览器的网站设置中允许摄像头，再点重试。'],
  missing: ['没有找到摄像头', '请连接摄像头或检查系统设备设置。仍可在画布上拖动绘制。'],
  busy: ['摄像头无法启动', '设备可能被其他应用占用，请关闭占用摄像头的应用再重试。'],
  permissionTimeout: ['等待授权超时', '尚未收到摄像头授权。请检查浏览器的权限提示，再点重试。'],
  unsupported: ['无法运行手势识别', '请启用 WebGL 和 WebAssembly，或使用鼠标和触控继续。'],
  model: ['本地手势模型加载失败', '请检查 mediapipe 文件是否完整，或重新载入离线资源。'],
  timeout: ['手势识别超时', '未及时收到模型结果，摄像头已关闭。可重试或直接绘画。'],
  interrupted: ['手势识别已中断', '设备连接或模型运行出现异常，当前作品仍在画布上。'],
};

function deviceProblem(error) {
  if (['NotAllowedError', 'SecurityError'].includes(error.name)) return 'denied';
  if (['NotFoundError', 'OverconstrainedError'].includes(error.name)) return 'missing';
  return 'busy';
}

export class Camera {
  session = null;
  suspended = false;

  constructor(video, onState, onResults) {
    this.video = video;
    this.onState = onState;
    this.onResults = onResults;
  }

  stop(problem) {
    const session = this.session;
    this.session = null;
    if (session) {
      cancelAnimationFrame(session.frame);
      clearTimeout(session.timer);
      release(session.stream);
      this.video.srcObject = null;
      // Never tear down a WASM graph while send() is using it.
      if (session.hands) {
        Promise.resolve(session.pending)
          .catch(() => {})
          .then(() => session.hands.close())
          .catch(() => {});
      }
    }
    this.onState(problem ? 'error' : 'idle', problem);
  }

  watch(session, problem, ms) {
    clearTimeout(session.timer);
    session.timer = setTimeout(() => {
      if (this.session === session) this.stop(problem);
    }, ms);
  }

  async start() {
    if (this.session) return;
    if (!navigator.mediaDevices?.getUserMedia) return this.stop('unavailable');
    const session = { ready: false, errors: 0 };
    this.session = session;
    this.onState('request');
    this.watch(session, 'permissionTimeout', 45000);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'user' }, width: { ideal: 960 }, height: { ideal: 540 } },
        audio: false,
      });
      // The browser's permission prompt may resolve long after Cancel or a retry.
      if (this.session !== session) return release(stream);
      session.stream = stream;
      const [track] = stream.getVideoTracks();
      if (!track) return this.stop('missing');
      track.addEventListener(
        'ended',
        () => {
          if (this.session === session) this.stop('interrupted');
        },
        { once: true },
      );
      this.watch(session, 'timeout', 20000);
      this.onState('loading');
      this.video.srcObject = stream;
      await this.video.play();
    } catch (error) {
      if (this.session === session) this.stop(deviceProblem(error));
      return;
    }
    if (this.session !== session) return;
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl || !window.WebAssembly) return this.stop('unsupported');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      const Hands = await loadHands();
      if (this.session !== session) return;
      const hands = new Hands({ locateFile: (file) => new URL(file, modelURL).href });
      session.hands = hands;
      hands.setOptions({
        maxNumHands: 2,
        modelComplexity: 1,
        minDetectionConfidence: 0.6,
        minTrackingConfidence: 0.6,
      });
      hands.onResults((results) => {
        if (this.session !== session) return;
        if (!session.ready) {
          session.ready = true;
          this.onState('live');
        }
        if (!this.suspended) {
          this.watch(session, 'timeout', 12000);
          this.onResults(results, this.video.videoWidth / this.video.videoHeight || 1);
        } else clearTimeout(session.timer);
      });
      this.process(session);
    } catch {
      if (this.session === session) this.stop('model');
    }
  }

  suspend(value) {
    this.suspended = value;
    const session = this.session;
    if (!session?.ready) return;
    if (value) clearTimeout(session.timer);
    else this.watch(session, 'timeout', 12000);
  }

  async process(session) {
    if (this.session !== session) return;
    if (
      (!this.suspended || !session.ready) &&
      this.video.readyState >= 2 &&
      this.video.currentTime !== session.lastTime
    ) {
      session.lastTime = this.video.currentTime;
      try {
        session.pending = session.hands.send({ image: this.video });
        await session.pending;
        session.errors = 0;
      } catch {
        if (this.session !== session) return;
        session.errors++;
        if (!session.ready || session.errors >= 5)
          return this.stop(session.ready ? 'interrupted' : 'model');
      }
    }
    if (this.session === session)
      session.frame = requestAnimationFrame(() => this.process(session));
  }
}
