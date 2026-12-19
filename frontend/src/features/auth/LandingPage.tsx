import { useEffect, useState } from 'react'
import {
  Activity, ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Clock3,
  Droplet, HeartHandshake, Quote, Utensils,
} from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { useAuth } from '@/app/authContext'
import { SmartImage } from '@/components/shared/SmartImage'
import { roleHome } from '@/routes/rolePaths'
import { LandingLightTrails } from './LandingLightTrails'
import { LandingCareFlow, LandingCountIn } from './LandingSequence'
import { doctors, sampleMeals, testimonials } from './landingContent'
import { ScrambleText } from './landingMotion'
import { useLandingDepth } from './useLandingDepth'
import './landing.css'

const images = `${import.meta.env.BASE_URL}landing/`
const waterBars = [38, 52, 68, 60, 84, 75, 96]

const services = [
  {
    icon: Utensils,
    title: 'Thực đơn cá nhân hóa',
    desc: 'Xem thực đơn bác sĩ xây dựng theo thể trạng và thói quen của bạn, cùng định lượng rõ ràng cho từng bữa.',
  },
  {
    icon: Activity,
    title: 'Theo dõi sinh hiệu',
    desc: 'Ghi lại cân nặng, huyết áp, đường huyết và nhịp tim để bạn và bác sĩ theo dõi thay đổi theo thời gian.',
  },
  {
    icon: Droplet,
    title: 'Nhật ký nước uống',
    desc: 'Ghi lại từng ly nước và xem tiến độ so với mục tiêu trong ngày.',
  },
  {
    icon: HeartHandshake,
    title: 'Kết nối với bác sĩ',
    desc: 'Trao đổi với bác sĩ phụ trách, đặt lịch tái khám và theo dõi các điều chỉnh thực đơn.',
  },
]

export function LandingPage() {
  const { user } = useAuth()
  const { hash } = useLocation()
  const [doctorIndex, setDoctorIndex] = useState(0)
  const [portion, setPortion] = useState(100)
  const doctor = doctors[doctorIndex]!
  const depthRoot = useLandingDepth()
  const startPath = user ? roleHome[user.role] : '/register'
  const startLabel = user ? 'Vào cổng của bạn' : 'Bắt đầu lộ trình'

  useEffect(() => {
    const anchor = document.getElementById(hash.slice(1))
    anchor?.scrollIntoView()
  }, [hash])

  return (
    <div ref={depthRoot} className="nc-landing">
      <LandingLightTrails />
      <LandingCountIn />
      <section className="nc-intro" data-depth-scene="hero" aria-labelledby="intro-title">
        <div className="nc-intro__stage" aria-hidden="true">
          <span className="nc-intro__orbit nc-intro__orbit--outer" />
          <span className="nc-intro__orbit nc-intro__orbit--inner" />
          <div className="nc-intro__plate">
            <img
              src={`${images}hero-salad.webp`}
              srcSet={`${images}hero-salad-mobile.webp 720w, ${images}hero-salad.webp 1280w`}
              sizes="(max-width: 48rem) min(82vw, 32rem), min(49vw, 53rem)"
              alt=""
              width="1280"
              height="1280"
              fetchPriority="high"
            />
          </div>
        </div>
        <div className="nc-intro__inner shell">
          <div className="nc-intro__copy">
            <h1 id="intro-title" className="nc-display">
              <ScrambleText>Ăn đúng.</ScrambleText>
              <ScrambleText className="nc-intro__accent">Sống khỏe.</ScrambleText>
            </h1>
            <p className="nc-intro__description">
              Kết nối với bác sĩ dinh dưỡng, theo dõi sức khỏe và xây dựng thực đơn phù hợp với bạn, từ những bữa ăn hằng ngày.
            </p>
            <div className="nc-intro__actions">
              <Link to={startPath} className="nc-cta">{startLabel}<ArrowUpRight size={18} aria-hidden="true" /></Link>
              <a href="#sample-menu" className="nc-text-action">Xem thực đơn mẫu<ArrowRight size={16} aria-hidden="true" /></a>
            </div>
          </div>
          <LandingCareFlow />
          <a href="#services" className="nc-scroll-link">
            <span><ArrowDown size={17} aria-hidden="true" /></span> Khám phá NutriCare
          </a>
        </div>
      </section>

      <section id="services" className="nc-section shell" aria-labelledby="services-title">
        <div className="nc-services">
          <div className="nc-services__story">
            <h2 id="services-title" className="nc-heading" data-scroll-reveal>
              <ScrambleText>Từ bữa ăn</ScrambleText>
              <ScrambleText>đến sức khỏe.</ScrambleText>
            </h2>
            <div className="nc-services__scene" aria-hidden="true" data-scroll-reveal data-depth-scene="services">
              <div className="nc-services__mark">
                <img src={`${import.meta.env.BASE_URL}nutricare-mark.svg`} width="72" height="72" alt="" />
              </div>
              <div className="nc-services__image">
                <img
                  src={`${images}fresh-produce.webp`}
                  alt=""
                  width="850"
                  height="1050"
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <div className="nc-water-card" data-scroll-reveal>
                <p><Droplet size={15} /> Nhật ký nước</p>
                <div className="nc-water-card__bars">
                  {waterBars.map((level) => <span key={level} style={{ height: `${level}%` }} />)}
                </div>
                <small>Minh họa 7 ngày</small>
              </div>
            </div>
          </div>
          <div className="nc-services__list">
            {services.map(({ icon: Icon, title, desc }) => (
              <article className="nc-service" key={title} data-scroll-reveal>
                <span className="nc-service__icon"><Icon size={23} aria-hidden="true" /></span>
                <div><h3>{title}</h3><p>{desc}</p></div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="sample-menu" className="nc-section nc-menu" aria-labelledby="menu-title">
        <div className="shell">
          <div className="nc-section-heading" data-scroll-reveal>
            <h2 id="menu-title" className="nc-heading"><ScrambleText>Một ngày trên bàn ăn.</ScrambleText></h2>
            <p>Khám phá các món minh họa cùng thời gian chuẩn bị, năng lượng và lượng đạm trong mỗi khẩu phần.</p>
          </div>
          <div className="nc-portion" data-scroll-reveal>
            <div>
              <label htmlFor="sample-portion">Khẩu phần minh họa</label>
              <output htmlFor="sample-portion">{portion}%</output>
            </div>
            <input
              id="sample-portion"
              type="range"
              min="50"
              max="150"
              step="25"
              value={portion}
              aria-valuetext={`${portion}% khẩu phần`}
              onChange={(event) => setPortion(event.currentTarget.valueAsNumber)}
            />
          </div>
          <div className="nc-menu__grid">
            {sampleMeals.map((meal) => (
              <article className="nc-meal" key={meal.id} data-scroll-reveal>
                <div className="nc-meal__image" data-depth-scene="meal">
                  <SmartImage src={images + meal.image} alt="" loading="lazy" decoding="async" />
                  <span>{meal.slot}</span>
                </div>
                <div className="nc-meal__body">
                  <h3>{meal.name}</h3>
                  <dl>
                    <div><dt className="sr-only">Thời gian</dt><dd><Clock3 size={14} aria-hidden="true" /> {meal.timeMin} phút</dd></div>
                    <div><dt className="sr-only">Năng lượng</dt><dd>{Math.round(meal.kcal * portion / 100)} kcal</dd></div>
                    <div><dt className="sr-only">Chất đạm</dt><dd>{Math.round(meal.protein * portion / 100)} g đạm</dd></div>
                  </dl>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="team" className="nc-section nc-team" aria-labelledby="team-title">
        <div className="shell">
          <h2 id="team-title" className="nc-heading" data-scroll-reveal><ScrambleText>Chuyên gia đồng hành.</ScrambleText></h2>
          <div className="nc-team__card">
            <div className="nc-team__image" data-scroll-reveal data-depth-scene="team">
              <SmartImage key={doctor.id} src={images + doctor.avatar} alt="" loading="lazy" decoding="async" />
            </div>
            <div className="nc-team__detail" data-scroll-reveal>
              <div aria-live="polite">
                <p className="nc-team__specialty">{doctor.title}</p>
                <h3>BS. {doctor.name}</h3>
                <p className="nc-team__bio">{doctor.bio}</p>
                <ul className="nc-team__tags">
                  {doctor.specialties.map((specialty) => <li key={specialty}>{specialty}</li>)}
                </ul>
              </div>
              <div className="nc-team__controls">
                <span className="nc-team__counter">
                  Hồ sơ minh họa · {doctorIndex + 1} / {doctors.length}
                </span>
                <div>
                  <button type="button" aria-label="Bác sĩ trước" onClick={() => setDoctorIndex((index) => (index + doctors.length - 1) % doctors.length)}>
                    <ArrowLeft size={18} aria-hidden="true" />
                  </button>
                  <button type="button" aria-label="Bác sĩ tiếp theo" onClick={() => setDoctorIndex((index) => (index + 1) % doctors.length)}>
                    <ArrowRight size={18} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="reviews" className="nc-section shell" aria-labelledby="reviews-title">
        <h2 id="reviews-title" className="nc-heading" data-scroll-reveal><ScrambleText>Trải nghiệm theo dõi.</ScrambleText></h2>
        <div className="nc-reviews">
          {testimonials.map(({ id, quote, name }) => (
            <figure key={id} data-scroll-reveal>
              <Quote size={26} aria-hidden="true" />
              <blockquote>{quote}</blockquote>
              <figcaption>{name} · Hồ sơ minh họa</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="nc-end" aria-labelledby="end-title">
        <div className="shell" data-scroll-reveal>
          <h2 id="end-title" className="nc-heading"><ScrambleText>Bắt đầu từ hôm nay.</ScrambleText></h2>
          <Link to={startPath} className="nc-cta">{startLabel}<ArrowUpRight size={18} aria-hidden="true" /></Link>
        </div>
      </section>
    </div>
  )
}
