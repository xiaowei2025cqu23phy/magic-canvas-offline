import { Camera, CAMERA_ERRORS } from '../input/camera.js';
import { handInput } from '../input/hands.js';

const byId = (id) => document.getElementById(id);

export function cameraUI({ studio, prefs, remember, notify }) {
  const panel = byId('camera-panel');
  const title = byId('camera-status');
  const note = byId('camera-note');
  const preview = byId('preview');
  const skeleton = byId('skeleton');
  const { resetHands, onResults } = handInput(studio);
  let state = 'idle';

  function showPreview(show) {
    preview.setAttribute('aria-pressed', String(show));
    byId('video-box').hidden = !show;
  }

  function setSkeleton(show) {
    prefs.skeleton = show;
    studio.showSkeleton = show;
    skeleton.setAttribute('aria-pressed', String(show));
  }

  function setTitle(value) {
    if (title.textContent !== value) title.textContent = value;
  }

  const liveText = () =>
    studio.paused
      ? ['手势已暂停', '现在可以调整手的位置，继续后移动食指绘制。']
      : ['请伸出手', '移动食指绘制，捏合爆发。'];

  function stateChange(next, problem) {
    state = next;
    const idle = state === 'idle';
    const live = state === 'live';
    const error = state === 'error';
    const cameraOn = !idle && !error;
    byId('gesture-mode').setAttribute('aria-pressed', String(cameraOn));
    byId('pointer-mode').setAttribute('aria-pressed', String(!cameraOn));
    panel.dataset.state = state;
    panel.hidden = idle;
    byId('camera-toggles').hidden = !live;
    byId('retry').hidden = !error;
    byId('exit-camera').textContent = live
      ? '关闭摄像头'
      : error
        ? '使用鼠标或触控'
        : '取消并使用触控';
    if (!live) {
      showPreview(false);
      resetHands();
    }
    if (idle) return;
    const [heading, description] = error
      ? CAMERA_ERRORS[problem]
      : {
          request: ['等待摄像头授权', '请允许摄像头访问。画面只用于本机手势识别。'],
          loading: ['正在加载本地模型', '准备手势识别时，你也可以直接在画布上画。'],
          live: liveText(),
        }[state];
    setTitle(heading);
    note.textContent = description;
  }

  const camera = new Camera(byId('input-video'), stateChange, (results, aspect) => {
    const count = onResults(results, aspect);
    setTitle(count ? '已识别 ' + count + ' 只手' : '请伸出手');
  });
  const start = () => {
    if (studio.paused) return notify('请先继续绘制，再开启手势');
    if (state === 'live') return;
    camera.start();
  };
  const stop = () => camera.stop();
  byId('gesture-mode').onclick = start;
  byId('pointer-mode').onclick = stop;
  byId('exit-camera').onclick = () => {
    stop();
    byId('pointer-mode').focus();
  };
  byId('retry').onclick = start;
  preview.onclick = () => showPreview(byId('video-box').hidden);
  skeleton.onclick = () => {
    setSkeleton(!studio.showSkeleton);
    remember();
  };
  setSkeleton(prefs.skeleton);
  window.addEventListener('pagehide', stop);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && camera.session) stop();
  });

  return {
    toggle: () => (camera.session ? stop() : start()),
    suspend: (value) => {
      if (value) resetHands();
      camera.suspend(value);
      if (state === 'live') {
        const [heading, description] = liveText();
        setTitle(heading);
        note.textContent = description;
      }
    },
    dismissError: () => {
      if (state === 'error') stop();
    },
    stop,
  };
}
