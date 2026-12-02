import { ArrowRight, BookOpen, Droplets, HeartPulse, Utensils } from 'lucide-react'
import { Link } from 'react-router'
import { useAuth } from '@/app/authContext'
import { InteractiveWaterGlass } from '@/components/VitalWidgets'
import { Button } from '@/components/ui/button'
import { roleHome } from '@/routes/rolePaths'

const features = [
  { Icon: Utensils, title: 'Thực đơn cá nhân', text: 'Theo dõi thực đơn do bác sĩ chỉ định và xem các bữa ăn trong ngày.' },
  { Icon: BookOpen, title: 'Nhật ký hằng ngày', text: 'Ghi lại bữa ăn, lượng nước uống và quá trình thực hiện kế hoạch.' },
  { Icon: HeartPulse, title: 'Chỉ số sức khỏe', text: 'Lưu cân nặng, huyết áp và đường huyết để theo dõi thay đổi.' },
]

export function LandingPage() {
  const { user } = useAuth()
  return <>
    <section className="shell hero">
      <div className="hero-copy">
        <p className="hero-kicker"><span /> Dinh dưỡng cá nhân</p>
        <h1>Chăm sóc sức khỏe <em>từ mỗi bữa ăn.</em></h1>
        <p>NutriCare kết nối bạn với bác sĩ dinh dưỡng để theo dõi thực đơn, thói quen ăn uống và chỉ số sức khỏe trong cùng một nơi.</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button asChild><Link to={user ? roleHome[user.role] : '/register'}>{user ? 'Vào cổng của bạn' : 'Tạo tài khoản'} <ArrowRight size={18} aria-hidden="true" /></Link></Button>
          <Button asChild variant="ghost"><a href="#features">Tìm hiểu NutriCare</a></Button>
        </div>
      </div>
      <figure className="hero-art">
        <div className="hero-orbit hero-orbit-outer" />
        <div className="hero-orbit hero-orbit-inner" />
        <div className="hero-device"><InteractiveWaterGlass currentMl={1450} /></div>
        <div className="hero-metric"><Droplets size={24} aria-hidden="true" /><div><p>Lượng nước hôm nay</p><strong>1.450 <small>/ 2.000 ml</small></strong></div></div>
        <figcaption>Minh họa theo dõi lượng nước</figcaption>
      </figure>
    </section>
    <section className="feature-band" id="features">
      <div className="shell py-12 sm:py-16">
        <h2 className="text-2xl font-bold sm:text-3xl">Theo dõi dinh dưỡng mỗi ngày</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {features.map(({ Icon, title, text }) => <article className="feature-card" key={title}>
            <span className="feature-icon"><Icon size={22} aria-hidden="true" /></span>
            <h3>{title}</h3><p>{text}</p>
          </article>)}
        </div>
      </div>
    </section>
  </>
}
