import { useState } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { useAuth } from '@/app/authContext'
import { SmartImage } from '@/components/shared/SmartImage'
import { Button } from '@/components/ui/button'
import { roleHome } from '@/routes/rolePaths'

const services = [
  {
    num: '01',
    title: 'Thực đơn cá nhân hóa',
    desc: 'Bác sĩ kê từng bữa ăn theo thể trạng, bệnh lý và thói quen bếp nhà kèm bảng công thức định lượng rõ ràng.',
  },
  {
    num: '02',
    title: 'Theo dõi 4 chỉ số sinh hiệu',
    desc: 'Ghi nhận cân nặng, huyết áp, đường huyết và nhịp tim trực quan ngay trên thiết bị số.',
  },
  {
    num: '03',
    title: 'Nhật ký nước uống mỗi ngày',
    desc: 'Theo dõi lượng nước nạp vào theo từng ly và nhắc nhẹ nhàng để đạt mục tiêu mỗi ngày.',
  },
  {
    num: '04',
    title: 'Đồng hành 1-1 cùng bác sĩ',
    desc: 'Nhắn tin trực tiếp, đặt lịch tái khám linh hoạt và nhận điều chỉnh thực đơn kịp thời.',
  },
]

const sampleMeals = [
  {
    id: 'r1',
    name: 'Bát Yến Mạch Bơ & Hạt Chia',
    slot: 'Bữa sáng',
    timeMin: 10,
    kcal: 340,
    protein: 14,
    image: 'https://images.unsplash.com/photo-1511690743698-d9d85f2fbf38?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'r2',
    name: 'Cá Hồi Áp Chảo Măng Tây',
    slot: 'Bữa trưa',
    timeMin: 18,
    kcal: 460,
    protein: 36,
    image: 'https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'r3',
    name: 'Ức Gà Cuộn Rau Củ Sốt Mè',
    slot: 'Bữa tối',
    timeMin: 15,
    kcal: 380,
    protein: 34,
    image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'r4',
    name: 'Sữa Chua Hy Lạp Hạnh Nhân',
    slot: 'Bữa phụ',
    timeMin: 5,
    kcal: 190,
    protein: 15,
    image: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=700&q=80',
  },
]

const doctors = [
  {
    id: 'd1',
    name: 'Trần Minh Khôi',
    title: 'Bác sĩ Dinh dưỡng Lâm sàng',
    bio: 'Hơn 12 năm kinh nghiệm trong lĩnh vực dinh dưỡng điều trị, tập trung xây dựng thực đơn cá nhân hóa dễ nấu tại nhà và theo dõi sát các chỉ số chuyển hóa.',
    specialties: ['Giảm cân lành mạnh', 'Rối loạn chuyển hóa', 'Dinh dưỡng lâm sàng'],
    avatar: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'd2',
    name: 'Lê Thảo Vy',
    title: 'Chuyên gia Dinh dưỡng Đái tháo đường',
    bio: 'Chuyên sâu về kiểm soát đường huyết qua chế độ ăn chỉ số đường huyết thấp (Low-GI), giúp ổn định HbA1c bền vững mà vẫn giữ trọn hương vị bữa cơm gia đình.',
    specialties: ['Kiểm soát đường huyết', 'Dinh dưỡng thai kỳ', 'Thực đơn Low-GI'],
    avatar: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'd3',
    name: 'Phạm Quốc Bảo',
    title: 'Bác sĩ Dinh dưỡng Tim mạch',
    bio: 'Đồng hành cùng bệnh nhân tăng huyết áp và rối loạn mỡ máu thông qua chế độ ăn giảm natri chuẩn DASH kết hợp theo dõi sinh hiệu định kỳ.',
    specialties: ['Tim mạch & Huyết áp', 'Chế độ ăn DASH', 'Phục hồi thể lực'],
    avatar: 'https://images.unsplash.com/photo-1537368910025-700350fe46c7?auto=format&fit=crop&w=600&q=80',
  },
]

const testimonials = [
  {
    id: 't1',
    name: 'Nguyễn Minh Anh',
    tag: 'Giảm 4.5 kg sau 8 tuần',
    quote: 'Thực đơn bác sĩ kê rất dễ nấu ở nhà. Mỗi món đều có hướng dẫn từng bước và định lượng rõ ràng nên tôi không còn áp lực khi ăn kiêng.',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80',
  },
  {
    id: 't2',
    name: 'Trần Hoàng Nam',
    tag: 'Ổn định đường huyết',
    quote: 'Chỉ cần nhập đường huyết sau ăn là bác sĩ nắm được ngay và điều chỉnh bữa tối kịp thời. Cảm giác luôn có chuyên gia đồng hành rất an tâm.',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
  },
  {
    id: 't3',
    name: 'Lê Thu Hà',
    tag: 'Kiểm soát huyết áp',
    quote: 'Chữ to rõ, phần theo dõi lượng nước và 4 chỉ số sinh hiệu trực quan, người lớn tuổi như tôi cũng thao tác dễ dàng mỗi ngày.',
    avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=200&q=80',
  },
]

export function LandingPage() {
  const { user } = useAuth()
  const [doctorIdx, setDoctorIdx] = useState(0)
  const currentDoc = doctors[doctorIdx] ?? doctors[0]!

  return (
    <div className="bg-paper text-ink">
      {/* Fullscreen Doctor Hero + Left-to-Right Scrim */}
      <section className="hero-full">
        <SmartImage
          src="https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=1800&q=85"
          alt="Bác sĩ dinh dưỡng tận tâm đồng hành cùng sức khỏe của bạn"
          className="nc-hero-zoom absolute inset-0 size-full object-cover object-[center_20%]"
        />
        <div className="hero-scrim pointer-events-none absolute inset-0" />

        <div className="shell relative z-10 my-auto py-16 sm:py-24">
          <h1 className="max-w-2xl text-4xl leading-[1.25] font-light tracking-[-0.02em] text-paper sm:text-6xl">
            <span className="block nc-fade-up">Sức Khỏe Của Bạn,</span>
            <span className="block nc-fade-up">Cam Kết Của Chúng Tôi</span>
            <span className="mt-1 block font-normal text-[#C8EFE2] italic nc-fade-up">
              về Dinh Dưỡng Chuẩn Mực
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-[#E6F4EE]">
            NutriCare kết nối bạn trực tiếp với bác sĩ dinh dưỡng lâm sàng để cá nhân hóa thực đơn hằng ngày và theo dõi sát các chỉ số sinh hiệu.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Button asChild className="px-7 py-3.5 shadow-lg">
              <Link to={user ? roleHome[user.role] : '/register'}>
                <span>{user ? 'Vào cổng của bạn' : 'Bắt đầu lộ trình'}</span>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </Button>
            <a
              href="#sample-menu"
              className="inline-flex min-h-11 items-center rounded-full bg-paper/95 px-6 py-2.5 text-sm font-bold text-ink transition hover:bg-white"
            >
              Xem thực đơn mẫu
            </a>
          </div>
        </div>
      </section>

      {/* Services Section */}
      <section id="services" className="shell py-20">
        <h2 className="text-3xl leading-[1.2] font-light tracking-[-0.02em] text-ink sm:text-5xl">
          Chăm sóc dinh dưỡng <span className="text-pine italic">toàn diện mỗi ngày</span>
        </h2>

        <div className="mt-12 divide-y divide-line border-y border-line">
          {services.map((sv) => (
            <div key={sv.num} className="grid grid-cols-1 items-baseline gap-4 py-7 md:grid-cols-12">
              <div className="text-sm font-bold text-pine md:col-span-2">{sv.num}</div>
              <div className="text-xl font-semibold text-ink sm:text-2xl md:col-span-5">{sv.title}</div>
              <div className="text-sm leading-relaxed text-[#3F544F] md:col-span-5">{sv.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Sample Menu Section */}
      <section id="sample-menu" className="bg-cream py-20">
        <div className="shell">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <h2 className="text-3xl font-light text-ink sm:text-4xl">
              Thực đơn mẫu <span className="text-pine italic">chuẩn y khoa</span>
            </h2>
            <p className="max-w-md text-sm text-quiet">
              Mỗi món ăn đều được tính sẵn năng lượng, tỷ lệ đạm – tinh bột – chất béo và định lượng natri rõ ràng.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {sampleMeals.map((meal) => (
              <article
                key={meal.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-line bg-paper transition-all hover:border-pine"
              >
                <div className="h-44 w-full bg-cream-deep">
                  <SmartImage src={meal.image} alt={meal.name} className="size-full object-cover" />
                </div>
                <div className="flex flex-1 flex-col justify-between gap-2 p-4">
                  <div>
                    <div className="text-xs font-bold text-pine">
                      {meal.slot} • {meal.timeMin} phút
                    </div>
                    <h3 className="mt-1 text-base font-bold text-ink">{meal.name}</h3>
                  </div>
                  <div className="text-sm font-semibold text-quiet">
                    {meal.kcal} kcal • Đạm {meal.protein}g
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Doctor Team Carousel */}
      <section id="team" className="bg-paper py-20">
        <div className="shell">
          <div className="max-w-3xl md:ml-auto">
            <h2 className="text-3xl leading-[1.24] font-light tracking-[-0.02em] text-ink sm:text-5xl">
              Đội ngũ <span className="text-pine italic">bác sĩ tận tâm</span> luôn đồng hành để mang đến chế độ dinh dưỡng{' '}
              <span className="text-pine italic">cá nhân hóa, chuẩn y khoa.</span>
            </h2>
          </div>

          <div className="mt-14 grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="space-y-2 lg:col-span-3">
              <div className="text-2xl font-light text-pine italic">BS.</div>
              <div className="text-3xl leading-tight font-bold text-ink">{currentDoc.name}</div>
              <div className="text-sm text-quiet">{currentDoc.title}</div>
            </div>

            <div className="lg:col-span-4">
              <div className="aspect-[4/4.3] overflow-hidden rounded-3xl bg-cream-deep">
                <SmartImage src={currentDoc.avatar} alt={currentDoc.name} className="size-full object-cover" />
              </div>
            </div>

            <div className="flex h-full flex-col justify-between gap-8 lg:col-span-5">
              <div className="space-y-5">
                <p className="text-sm leading-relaxed text-[#364A45] sm:text-base">{currentDoc.bio}</p>
                <div>
                  <div className="mb-2.5 text-xs font-bold text-quiet">Lĩnh vực chuyên môn</div>
                  <div className="flex flex-wrap gap-2">
                    {currentDoc.specialties.map((sp) => (
                      <span
                        key={sp}
                        className="rounded-full border border-[#C6DFD7] bg-mint-soft px-3.5 py-1.5 text-xs font-semibold text-pine"
                      >
                        {sp}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-line pt-6">
                <span className="text-sm font-bold text-quiet tabular-nums">
                  {doctorIdx + 1} / {doctors.length}
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    aria-label="Bác sĩ trước"
                    onClick={() => setDoctorIdx((i) => (i - 1 + doctors.length) % doctors.length)}
                    className="flex size-11 items-center justify-center rounded-full border border-[#C6D8D2] bg-paper text-ink transition hover:border-pine"
                  >
                    <ArrowLeft size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Bác sĩ tiếp theo"
                    onClick={() => setDoctorIdx((i) => (i + 1) % doctors.length)}
                    className="flex size-11 items-center justify-center rounded-full bg-pine text-paper transition hover:bg-pine-hover"
                  >
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section id="reviews" className="bg-cream-soft py-20">
        <div className="shell">
          <div className="max-w-3xl md:mx-auto md:text-center">
            <h2 className="text-3xl leading-[1.2] font-light tracking-[-0.02em] text-ink sm:text-5xl">
              Đằng Sau Mỗi Thực Đơn
              <span className="mt-1 block text-pine italic">Là Một Hành Trình</span>
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
            {testimonials.map((t) => (
              <div
                key={t.id}
                className="flex h-full flex-col justify-between gap-6 rounded-2xl border border-line bg-paper p-6"
              >
                <p className="text-sm leading-relaxed text-[#2A3F3A]">"{t.quote}"</p>
                <div className="flex items-center gap-3">
                  <SmartImage src={t.avatar} alt={t.name} className="size-10 rounded-full object-cover" />
                  <div>
                    <div className="text-sm font-bold text-ink">{t.name}</div>
                    <div className="text-xs text-quiet">{t.tag}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
