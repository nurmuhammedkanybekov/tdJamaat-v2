// #/qibla — the direction of the Kaaba. The bearing is calculated (adhan's
// great-circle Qibla) from the chosen city, or from the phone's location if
// the person allows it. On a phone with a compass the dial turns with the
// phone; elsewhere it shows the bearing from north.
import React, { useEffect, useState } from 'react';
import { Coordinates, Qibla } from 'adhan';
import { Compass, LocateFixed } from 'lucide-react';
import type { Theme } from '../theme';
import { t } from '../i18n';
import { AppFrame } from './AppFrame';
import { loadCity } from '../utils/city';

type Heading = number | null;
interface OrientationEventIOS extends DeviceOrientationEvent { webkitCompassHeading?: number }
interface DOEStatic { requestPermission?: () => Promise<'granted' | 'denied'> }

const KM_TO_MECCA = (lat: number, lng: number) => {
    const R = 6371, toR = (d: number) => d * Math.PI / 180;
    const [a1, b1, a2, b2] = [toR(lat), toR(lng), toR(21.4225), toR(39.8262)];
    return Math.round(2 * R * Math.asin(Math.sqrt(Math.sin((a2 - a1) / 2) ** 2 + Math.cos(a1) * Math.cos(a2) * Math.sin((b2 - b1) / 2) ** 2)));
};


export const QiblaPage: React.FC<{ theme: Theme; onToggleTheme: () => void }> = ({ theme, onToggleTheme }) => {
    const city = loadCity();
    const [place, setPlace] = useState<{ lat: number; lng: number; label: string }>({ lat: city.lat, lng: city.lng, label: city.name });
    const [heading, setHeading] = useState<Heading>(null);
    const [compass, setCompass] = useState<'off' | 'on' | 'denied' | 'none'>('off');
    const [locating, setLocating] = useState(false);
    const [locError, setLocError] = useState(false);
    const bearing = Qibla(new Coordinates(place.lat, place.lng));

    // The phone's heading (0 = north), when it has a compass and we are allowed.
    useEffect(() => {
        if (compass !== 'on') return;
        const on = (e: DeviceOrientationEvent) => {
            const ios = (e as OrientationEventIOS).webkitCompassHeading;
            if (typeof ios === 'number') setHeading(ios);
            else if (e.absolute && typeof e.alpha === 'number') setHeading(360 - e.alpha);
        };
        window.addEventListener('deviceorientationabsolute' as 'deviceorientation', on);
        window.addEventListener('deviceorientation', on);
        return () => { window.removeEventListener('deviceorientationabsolute' as 'deviceorientation', on); window.removeEventListener('deviceorientation', on); };
    }, [compass]);

    const startCompass = async () => {
        if (typeof window.DeviceOrientationEvent === 'undefined') { setCompass('none'); return; }
        const req = (window.DeviceOrientationEvent as unknown as DOEStatic).requestPermission;
        if (req) {
            try { setCompass((await req()) === 'granted' ? 'on' : 'denied'); } catch { setCompass('denied'); }
        } else setCompass('on');
    };
    const locate = () => {
        if (!navigator.geolocation) { setLocError(true); return; }
        setLocating(true); setLocError(false);
        navigator.geolocation.getCurrentPosition(
            p => { setPlace({ lat: p.coords.latitude, lng: p.coords.longitude, label: t('Азыркы жериңиз') }); setLocating(false); },
            // Refused or not found: said plainly (the chosen city stays).
            () => { setLocating(false); setLocError(true); },
            { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 }
        );
    };

    // The dial turns so north points to the real north; the Kaaba mark sits at
    // the Qibla bearing on it. Without a compass the dial stays north-up.
    const dial = heading === null ? 0 : -heading;
    const facing = heading !== null && Math.abs(((bearing - heading + 540) % 360) - 180) < 4;
    // A short buzz the moment the phone comes round to the Qibla.
    useEffect(() => { if (facing) { try { navigator.vibrate?.([30, 60, 30]); } catch { /* no vibration */ } } }, [facing]);

    return (
        <AppFrame page="qibla" title={t('Кыбла')} kicker={place.label} theme={theme} onToggleTheme={onToggleTheme}>
            <div className="qibla-page">
                <div className="qibla-left">
                <div className={`qibla ${facing ? 'is-facing' : ''}`} role="img" aria-label={t('Кыбла: түндүктөн {0}°', Math.round(bearing))}>
                    <svg viewBox="-120 -120 240 240" className="qibla-dial" style={{ transform: `rotate(${dial}deg)` }} aria-hidden="true">
                        <circle r="112" className="qibla-ring" />
                        <circle r="96" className="qibla-ring is-thin" />
                        {Array.from({ length: 72 }, (_, i) => (
                            <line key={i} y1={-112} y2={i % 18 === 0 ? -100 : i % 2 === 0 ? -105 : -108} className={i % 18 === 0 ? 'qibla-tick is-major' : 'qibla-tick'} transform={`rotate(${i * 5})`} />
                        ))}
                        {/* An eight-petalled rosette of horns in the centre, like the middle of a шырдак. */}
                        {Array.from({ length: 8 }, (_, i) => (
                            <path key={`h${i}`} transform={`rotate(${i * 45}) translate(0,-44) scale(.32)`} className="qibla-horn"
                                d="M0 30 C0 10 8 -2 21 -5 C35 -8 42 5 37 15 C32 24 20 23 20 15 C20 9 26 7 29 11 M0 30 C0 10 -8 -2 -21 -5 C-35 -8 -42 5 -37 15 C-32 24 -20 23 -20 15 C-20 9 -26 7 -29 11" />
                        ))}
                        <circle r="62" className="qibla-ring is-thin" />
                        {/* The angle itself: an arc from north round to the Qibla. */}
                        <path className="qibla-arc" d={`M0 -78 A78 78 0 ${bearing > 180 ? 1 : 0} 1 ${78 * Math.sin(bearing * Math.PI / 180)} ${-78 * Math.cos(bearing * Math.PI / 180)}`} />
                        {(['N', 'E', 'S', 'W'] as const).map((c, i) => (
                            <text key={c} transform={`rotate(${i * 90}) translate(0,-86) rotate(${-i * 90})`} className={`qibla-point ${c === 'N' ? 'is-north' : ''}`} textAnchor="middle" dominantBaseline="middle">{c}</text>
                        ))}
                        {/* The Kaaba on the dial, at the Qibla bearing. */}
                        <g transform={`rotate(${bearing})`}>
                            <path d="M0 -70 L5 -12 L0 0 L-5 -12 Z" className="qibla-needle" />
                            <path d="M0 0 L3 10 L0 22 L-3 10 Z" className="qibla-tail" />
                            <g transform="translate(0,-84)">
                                <rect x={-9} y={-9} width={18} height={18} className="qibla-kaaba" />
                                <line x1={-9} x2={9} y1={-4} y2={-4} className="qibla-kaaba-band" />
                            </g>
                        </g>
                        <circle r="5" className="qibla-hub" />
                    </svg>
                    {heading !== null && <span className="qibla-top" aria-hidden="true" />}
                </div>

                </div>
                <div className="qibla-right">
                <p className="qibla-say">
                    {facing ? t('Сиз Кыблага карап турасыз.') : heading !== null ? t('Телефонду Кааба белгиси жогору келгенче буруңуз.') : t('Кааба белгиси Кыбланы көрсөтөт.')}
                </p>

                {/* The figures, as a ledger: the angle and the distance (the place is in the title). */}
                <dl className="acct-held qibla-figs">
                    <div><dt>{t('түндүктөн')}</dt><dd className="tabular" style={{ color: 'var(--gold)' }}>{Math.round(bearing)}°</dd></div>
                    <div><dt>{t('Меккеге чейин')}</dt><dd className="tabular">{KM_TO_MECCA(place.lat, place.lng).toLocaleString()}<small> {t('км')}</small></dd></div>
                </dl>

                {compass !== 'on' ? (
                    <button onClick={startCompass} className="qibla-start"><Compass className="w-5 h-5" strokeWidth={1.4} />{t('Компасты күйгүзүү')}</button>
                ) : null}
                <button onClick={locate} disabled={locating} className="qibla-locate"><LocateFixed className="w-4 h-4" strokeWidth={1.4} />{locating ? t('Изделүүдө…') : t('Менин жайгашкан жерим')}</button>
                {locError && <p className="qibla-locerr" role="status">{t('Жайгашкан жериңиз табылган жок. Телефондун жөндөөлөрүндө бул сайтка жайгашкан жерди колдонууга уруксат бериңиз. Азырынча тандалган шаар боюнча көрсөтүлөт.')}</p>}
                {compass === 'denied' && <p className="text-[0.82rem] italic mt-3" style={{ color: 'var(--danger)' }}>{t('Компаска уруксат берилген жок. Браузердин жөндөөлөрүнөн уруксат бериңиз.')}</p>}
                {compass === 'none' && <p className="text-[0.82rem] italic mt-3" style={{ color: 'var(--text-muted)' }}>{t('Бул түзмөктө компас жок. Даражаны колдонуңуз.')}</p>}
                {compass === 'on' && heading === null && <p className="text-[0.82rem] italic mt-3" style={{ color: 'var(--text-muted)' }}>{t('Компас күтүлүүдө… Телефонду сегиз сымал кыймылдатып көрүңүз.')}</p>}

                <ol className="qibla-steps">
                    <li>{t('Телефонду алаканыңызга түз коюңуз.')}</li>
                    <li>{t('Кааба белгиси жогору келгенче айланыңыз. Келгенде телефон дирилдейт.')}</li>
                    <li>{t('Темирден, магниттен жана унаадан алысыраак туруңуз.')}</li>
                </ol>
                </div>
            </div>
        </AppFrame>
    );
};
