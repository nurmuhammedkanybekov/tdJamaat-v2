import React from 'react';
import { PageNotLoaded } from '../lazyLoad';
import { t } from '../i18n';

const RETRY = [4_000, 12_000, 34_000], KEY = 'tdjamaat-guard';
const tries = () => { try { const [n, at] = (sessionStorage.getItem(KEY) ?? '').split(':').map(Number); return n && Date.now() - at < 180_000 ? n : 0; } catch { return 0; } };

/** An error stays inside the page it happened in. A page that did not arrive is asked for again: when the internet is back, and a few times by itself. */
export class Guard extends React.Component<{ at?: string; frame?: (body: React.ReactNode) => React.ReactNode; children: React.ReactNode }, { error: Error | null }> {
    state = { error: null as Error | null };
    timer = 0;
    static getDerivedStateFromError(error: Error) { return { error }; }
    componentDidCatch(error: Error) {
        console.warn('[tdJamaat] page error:', error.message);
        if (!(error instanceof PageNotLoaded)) return;
        window.addEventListener('online', this.reload);
        const n = tries();
        if (navigator.onLine !== false && n < RETRY.length) this.timer = window.setTimeout(() => {
            try { sessionStorage.setItem(KEY, `${n + 1}:${Date.now()}`); } catch {}
            this.reload();
        }, RETRY[n]);
    }
    componentDidUpdate(prev: { at?: string }) { if (this.state.error && prev.at !== this.props.at) { this.stop(); this.setState({ error: null }); } }
    componentWillUnmount() { this.stop(); }
    stop = () => { window.clearTimeout(this.timer); window.removeEventListener('online', this.reload); };
    // the browser remembers a file that failed, so only a fresh page asks for it again
    reload = () => { window.location.reload(); };
    again = () => { if (this.state.error instanceof PageNotLoaded) this.reload(); else this.setState({ error: null }); };
    render() {
        const { error } = this.state;
        if (!error) return this.props.children;
        const net = error instanceof PageNotLoaded, off = net && navigator.onLine === false;
        const body = (
            <div role="alert" className="guard">
                <p className="font-display">{off ? t('Интернет жок') : net ? t('Барак ачылган жок') : t('Бир ката кетти')}</p>
                <p>{off ? t('Интернет келгенде бул барак өзү ачылат.') : net ? t('Бир аздан кийин өзү кайра аракет кылат.') : t('Белгилегендериңиз сакталып турат.')}</p>
                <button type="button" className="btn btn-ghost" onClick={this.again}>{t('Кайра аракет кылуу')}</button>
            </div>
        );
        return this.props.frame ? this.props.frame(body) : body;
    }
}
