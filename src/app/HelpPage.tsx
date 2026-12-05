// #/help — how to use the app, told to each kind of person separately. A
// visitor reads about the app only: nothing about houses, people or chats. A
// captain who has never seen the site should be able to do a week's work
// from this page alone: where to go in, what to press, in what order.
import React, { useContext, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { Theme } from '../theme';
import { t } from '../i18n';
import { AppFrame } from './AppFrame';
import { AppContext } from './context';
import { go } from './route';
import { METRICS } from '../utils/insights';
import { metricLabel, metricName } from '../utils/metrics';

type Who = 'guest' | 'member' | 'leader' | 'inspector';
type Step = { title: string; body: string; where?: string; to?: string };

const steps = (who: Who): Step[] => {
    // Someone who is not of the jamaat: the app itself, nothing about the people in it.
    if (who === 'guest') return [
        { title: t('Менин күнүм'), body: t('Кийинки намаз, бүгүнкү пландар жана күндүн аяты.'), where: t('Менин күнүм'), to: '#/today' },
        { title: t('Намаз жана Кыбла'), body: t('Шаарыңызды тандаңыз: намаз убактылары жана Кыбла ошого жараша.'), where: t('Намаз убактылары'), to: '#/namaz' },
        { title: t('Куран'), body: t('Барак же сүрө боюнча окуп, угуңуз. Кайда токтогонуңуз эсте калат.'), where: t('Куран'), to: '#/quran' },
        { title: t('Тасбихат жана зикир'), body: t('Намаздан кийинки тасбихат жана санагыч, апталык максат менен.'), where: t('Зикир'), to: '#/zikr' },
        { title: t('Жевшен'), body: t('100 бөлүм, араб тилинде окулушу менен. Өз ылдамдыгыңызды тандайсыз, бүгүнкү үлүш ошого жараша.'), where: t('Меню → Жевшен'), to: '#/zikr/cevsen' },
        { title: t('Календарь'), body: t('Хижрий күндөр, ыйык күндөр, күндүн пландары, орозо жана эскертмелер.'), where: t('Календарь'), to: '#/calendar' },
        { title: t('Колдонмо катары'), body: t('Колдонмо катары орнотсоңуз, бир басуу менен ачылат жана интернетсиз иштейт.'), where: t('Меню → Колдонмону орнотуу'), to: '#/install' }
    ];
    if (who === 'leader') return [
        { title: t('Кирүү'), body: t('«Капитан, icl же админ» бөлүмүндө үйүңүздү тандап, сыр сөздү жазасыз. Сыр сөз админде. Телефон кийин эстеп калат.'), where: t('Кирүү → Капитан'), to: '#/overview' },
        { title: t('Аптанын сандарын киргизүү'), body: t('Жыйынтыктар → «Маалымат кошуу». Ар бир адамдын сандары, андан кийин «Сактоо». Кийин оңдоого болот.'), where: t('Жыйынтыктар → Маалымат кошуу'), to: '#/overview' },
        { title: t('Мүчөлөрдү киргизүү'), body: t('«Мүчөлөрдүн кирүүсүнө» үйдөгүлөрдүн email даректерин жазыңыз. Алар кирип, өз жыйынтыгын көрөт.'), where: t('Меню → Мүчөлөрдүн кирүүсү'), to: '#/overview' },
        { title: t('Жаттоону белгилөө'), body: t('Жатка айтып берилгенин ушул жерге жазасыз: ким, кайсы сүрө, кайсы аяттар. Упай бербейт, профилде көрүнөт.'), where: t('Меню → Жаттоо'), to: '#/overview' },
        { title: t('Пландар'), body: t('Үйдүн жаттоо, Куран жана китеп пландары. Көңүл керектер биринчи.'), where: t('Меню → Пландар'), to: '#/overview' },
        { title: t('Жыйында көрсөтүү'), body: t('«Чоң экран» режими проектор жана телевизор үчүн. «Аптанын жыйынтыгы» аптаны кыскача көрсөтөт.'), where: t('Меню → Чоң экран') },
        { title: t('Үйдүн чаты'), body: t('Үйдүн, капитандардын жана жамааттын чаттары.'), where: t('Меню → Чаттар'), to: '#/chat' },
        { title: t('Сурамжылоо жана жеке кат'), body: t('Чатта жазуунун жанындагы диаграмма баскычы сурамжылоо ачат. «Жеке каттар» бөлүмүндө жамааттагы каалаган адамга жеке жазасыз.'), where: t('Меню → Чаттар'), to: '#/chat' },
        { title: t('Топтор'), body: t('Топтун атын жазып, адамдарын тандаңыз. Аны ошолор гана көрөт.'), where: t('Меню → Чаттар → Жаңы топ'), to: '#/chat' }
    ];
    if (who === 'inspector') return [
        { title: t('Кирүү'), body: t('«Капитан, icl же админ» бөлүмүндө icl жана сыр сөз.'), where: t('Кирүү → icl'), to: '#/overview' },
        { title: t('Баалоо'), body: t('Ар бир бөлүккө 0дөн 5ке чейин. Админ тазалыкты күйгүзгөн аптада үйгө 25 упайга чейин кошулат.'), where: t('Жыйынтыктар → Тазалык'), to: '#/overview' },
        { title: t('Капитандар менен сүйлөшүү'), body: t('«Капитандар» чатын капитандар, icl жана админ гана көрөт.'), where: t('Меню → Чаттар'), to: '#/chat' }
    ];
    return [
        { title: t('Google менен кирүү'), body: t('Google аркылуу. Gmail дарегиңиз капитанда жазылган болушу керек.'), where: t('Кирүү → Мүчө'), to: '#/overview' },
        { title: t('Күн сайын'), body: t('«Менин күнүм»: кийинки намаз, бүгүнкү тасбихат, Куран.'), where: t('Менин күнүм'), to: '#/today' },
        { title: t('Санап туруу'), body: t('Колдонмодо саналган зикир, салават жана беттер капитандын формасына түшөт.'), where: t('Зикир'), to: '#/zikr' },
        { title: t('Пландарым'), body: t('Жаттоо, Куран жана китеп пландары. Капитанга окуп бергениңизди ал «Угулду» деп белгилейт.'), where: t('Меню → Жаттоо'), to: '#/house/me?jattoo' },
        { title: t('Календарь жана орозо'), body: t('Хижрий күн, майрамдар жана сүннөт орозолор. Орозону пландап, белгилеңиз.'), where: t('Меню → Календарь'), to: '#/calendar' },
        { title: t('Өз жыйынтыгыңыз'), body: t('Апталар, план, сыйлыктар жана жаттоо. Бөлүшүүгө болот.'), where: t('Меню → Менин барагым'), to: '#/house/me' },
        { title: t('Үй жана жамаат'), body: t('«Үйүм»: үйдүн адамдары жана чаты. «Жамааттын жыйынтыгы»: үйлөрдүн жарышы.'), where: t('Меню → Үйүм'), to: '#/house' },
        { title: t('Жеке кат'), body: t('Жамааттагы каалаган адамга жеке жаза аласыз. Аны экөөңүз гана көрөсүз.'), where: t('Чаттар → Жеке каттар'), to: '#/chat' },
        { title: t('Жооп берүү жана өзгөртүү'), body: t('Билдирүүнү басыңыз: жооп, көчүрүү, өзгөртүү (48 саат) же өчүрүү.'), where: t('Чаттар'), to: '#/chat' },
        { title: t('Колдонмо катары'), body: t('Колдонмо катары орнотсоңуз, бир басуу менен ачылат жана интернетсиз иштейт.'), where: t('Меню → Колдонмону орнотуу'), to: '#/install' }
    ];
};

const WHO: Array<{ key: Who; label: () => string }> = [
    { key: 'member', label: () => t('Мүчө') }, { key: 'leader', label: () => t('Капитан') }, { key: 'inspector', label: () => 'icl' }
];

export const HelpPage: React.FC<{ theme: Theme; onToggleTheme: () => void }> = ({ theme, onToggleTheme }) => {
    const { signedIn, role, member } = useContext(AppContext);
    const mine: Who = signedIn && (role === 'leader' || role === 'inspector') ? role : signedIn && (role === 'admin' || role === 'admin2') ? 'leader' : 'member';
    // Each guide only for those it is for: the captains' and icl's ways of
    // working are not for visitors. The admins see all three.
    const insider = signedIn || member?.status === 'linked';
    const allowed: Who[] = signedIn && (role === 'admin' || role === 'admin2') ? ['member', 'leader', 'inspector']
        : signedIn && role === 'leader' ? ['member', 'leader']
            : signedIn && role === 'inspector' ? ['inspector'] : insider ? ['member'] : ['guest'];
    const [who, setWho] = useState<Who>(mine);
    const list = steps(allowed.includes(who) ? who : allowed[0]);
    return (
        <AppFrame page="help" title={t('Кантип колдонуу керек')} theme={theme} onToggleTheme={onToggleTheme}>
            <div className="max-w-[44rem] mx-auto pt-8">
                {allowed.length > 1 && <div className="help-who" role="tablist" aria-label={t('Ким үчүн')}>
                    {WHO.filter(w => allowed.includes(w.key)).map(w => (
                        <button key={w.key} role="tab" aria-selected={who === w.key} onClick={() => setWho(w.key)} className={who === w.key ? 'is-on' : ''}>
                            {w.label()}{w.key === mine && <span className="help-you">{t('сиз')}</span>}
                        </button>
                    ))}
                </div>}

                <ol className="help-steps mt-10">
                    {list.map((s, i) => (
                        <li key={s.title}>
                            <span className="help-n font-display tabular" aria-hidden="true">{i + 1}</span>
                            <div className="min-w-0">
                                <h2 className="font-display text-[1.55rem] sm:text-[1.8rem] leading-tight" style={{ color: 'var(--text-primary)' }}>{s.title}</h2>
                                <p className="mt-2 text-[1rem] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{s.body}</p>
                                {s.where && (
                                    s.to
                                        ? <button onClick={() => go(s.to!)} className="help-where mt-3">{s.where}<ArrowRight className="w-3.5 h-3.5" /></button>
                                        : <span className="help-where mt-3">{s.where}</span>
                                )}
                            </div>
                        </li>
                    ))}
                </ol>

                {who !== 'inspector' && insider && (
                    <section className="mt-16">
                        <div className="eyebrow" style={{ color: 'var(--gold)' }}>{t('Сегиз амал')}</div>
                        <p className="font-display text-[1.4rem] sm:text-[1.6rem] leading-snug mt-2" style={{ color: 'var(--text-primary)' }}>{t('Жумалык план ушул сегиз амалдан турат. План толук аткарылса 220 упай.')}</p>
                        <dl className="help-metrics mt-6">
                            {METRICS.map(m => (
                                <div key={m}><dt className="tabular">{metricLabel(m)}</dt><dd>{metricName(m)}</dd></div>
                            ))}
                        </dl>
                    </section>
                )}

                {insider && <p className="mt-14 text-[0.9rem] italic" style={{ color: 'var(--text-muted)' }}>{t('Суроолор: «Чаттар» аркылуу админге.')}</p>}
            </div>
        </AppFrame>
    );
};
