// 렌더 중 예외가 나도 흰 화면 대신 복구 화면을 보여 준다. 학습 기록은 저장소에 그대로 있으므로
// 파싱 없이 원본을 내려받을 수 있게 한다. JSX 없이 작성해 Node 테스트에서도 불러올 수 있다.
import { Component, createElement as h } from 'react';
import { rawBackupText } from '../lib/backup.js';

export function CrashScreen({ error, onDownload, onReload }) {
  return h(
    'div',
    { className: 'app-shell', role: 'alert', style: { padding: 20 } },
    h('div', { className: 'card' },
      h('h2', null, '앱에 문제가 생겼어요'),
      h('p', { className: 'muted' }, '학습 기록은 이 기기에 그대로 남아 있어요. 먼저 백업 파일을 내려받은 뒤 다시 시도해 주세요.'),
      error ? h('p', { className: 'muted', style: { fontSize: '0.78rem' } }, String(error.message ?? error)) : null,
      h('button', { type: 'button', className: 'primary full', onClick: onDownload }, '기록 백업 파일 내려받기'),
      h('button', { type: 'button', className: 'full', style: { marginTop: 8 }, onClick: onReload }, '다시 불러오기'),
    ),
  );
}

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  download = () => {
    const text = rawBackupText() ?? '{}';
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `toeic-800-backup-raw-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  render() {
    if (this.state.error) {
      return h(CrashScreen, { error: this.state.error, onDownload: this.download, onReload: () => window.location.reload() });
    }
    return this.props.children;
  }
}
