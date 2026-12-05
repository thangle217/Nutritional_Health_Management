import React, { useState, useEffect, useRef } from 'react';
import {
  Utensils,
  Heart,
  BookOpen,
  Calendar,
  MessageCircle,
  User,
  Search,
  Check,
  X,
  Plus,
  Minus,
  Clock,
  Zap,
  Activity,
  Bell,
  Shield,
  Users,
  FileText,
  ArrowRight,
  ArrowLeft,
  Download,
  AlertTriangle,
  CheckCircle2,
  Play,
  Pause,
  RotateCcw,
  Eye,
  EyeOff,
  SlidersHorizontal,
  Star,
  Video,
  VideoOff,
  Mic,
  MicOff,
  PhoneOff,
  MapPin,
  Award,
  ChevronRight,
  Send,
  LogOut
} from 'lucide-react';

// ============================================================================
// 1. DỮ LIỆU KHỞI TẠO & HÀM TIỆN ÍCH Y KHOA
// ============================================================================
const INITIAL_DOCTORS = [
  {
    id: 'd1',
    name: 'Trần Minh Khôi',
    title: 'Bác sĩ Dinh dưỡng Lâm sàng',
    hospital: 'Khoa Dinh dưỡng • NutriCare Center',
    rating: 4.9,
    expYears: 12,
    patientsCount: '420+',
    feeOnce: '250.000đ',
    feeWeekly: '890.000đ',
    bio: 'Hơn 12 năm kinh nghiệm trong lĩnh vực dinh dưỡng điều trị, tập trung xây dựng thực đơn cá nhân hóa dễ nấu tại nhà và theo dõi sát các chỉ số chuyển hóa.',
    specialties: ['Giảm cân lành mạnh', 'Rối loạn chuyển hóa', 'Dinh dưỡng lâm sàng'],
    cases: 14,
    maxCases: 20,
    avatar: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'd2',
    name: 'Lê Thảo Vy',
    title: 'Chuyên gia Dinh dưỡng Đái tháo đường',
    hospital: 'Trung tâm Chuyển hóa • NutriCare',
    rating: 4.8,
    expYears: 9,
    patientsCount: '310+',
    feeOnce: '250.000đ',
    feeWeekly: '890.000đ',
    bio: 'Chuyên sâu về kiểm soát đường huyết qua chế độ ăn chỉ số đường huyết thấp (Low-GI), giúp ổn định HbA1c bền vững mà vẫn giữ trọn hương vị bữa cơm gia đình.',
    specialties: ['Kiểm soát đường huyết', 'Dinh dưỡng thai kỳ', 'Thực đơn Low-GI'],
    cases: 16,
    maxCases: 20,
    avatar: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'd3',
    name: 'Phạm Quốc Bảo',
    title: 'Bác sĩ Dinh dưỡng Tim mạch',
    hospital: 'Đơn vị Tim mạch & Dinh dưỡng DASH',
    rating: 5.0,
    expYears: 10,
    patientsCount: '280+',
    feeOnce: '280.000đ',
    feeWeekly: '980.000đ',
    bio: 'Đồng hành cùng bệnh nhân tăng huyết áp và rối loạn mỡ máu thông qua chế độ ăn giảm natri chuẩn DASH kết hợp theo dõi sinh hiệu định kỳ.',
    specialties: ['Tim mạch & Huyết áp', 'Chế độ ăn DASH', 'Phục hồi thể lực'],
    cases: 12,
    maxCases: 20,
    avatar: 'https://images.unsplash.com/photo-1537368910025-700350fe46c7?auto=format&fit=crop&w=600&q=80'
  }
];

const TESTIMONIALS = [
  {
    id: 't1',
    name: 'Nguyễn Minh Anh',
    tag: 'Giảm 4.5 kg sau 8 tuần',
    quote: 'Thực đơn bác sĩ kê rất dễ nấu ở nhà. Mỗi món đều có hướng dẫn từng bước và định lượng rõ ràng nên tôi không còn áp lực khi ăn kiêng.',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80'
  },
  {
    id: 't2',
    name: 'Trần Hoàng Nam',
    tag: 'Ổn định đường huyết',
    quote: 'Chỉ cần nhập đường huyết sau ăn là bác sĩ nắm được ngay và điều chỉnh bữa tối kịp thời. Cảm giác luôn có chuyên gia đồng hành rất an tâm.',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80'
  },
  {
    id: 't3',
    name: 'Lê Thu Hà',
    tag: 'Kiểm soát huyết áp',
    quote: 'Chữ to rõ, phần theo dõi lượng nước và 4 chỉ số sinh hiệu trực quan, người lớn tuổi như tôi cũng thao tác dễ dàng mỗi ngày.',
    avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=200&q=80'
  },
  {
    id: 't4',
    name: 'Đặng Quỳnh Như',
    tag: 'Dinh dưỡng cân bằng',
    quote: 'Bảng công thức có sẵn đồng hồ bấm giờ từng bước cực kỳ tiện. Tôi nấu bữa trưa chuẩn dinh dưỡng chỉ mất 15 phút mà cả nhà đều khen ngon.',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80'
  }
];

const INITIAL_RECIPES = [
  {
    id: 'r1',
    name: 'Bát Yến Mạch Bơ & Hạt Chia',
    mealSlot: 'Bữa sáng',
    kcal: 340,
    protein: 14,
    carbs: 38,
    fat: 14,
    timeMin: 10,
    difficulty: 'Dễ',
    diets: ['Ít muối', 'Ít tinh bột', 'Thanh đạm'],
    shortDesc: 'Giàu chất xơ hòa tan giúp no lâu và ổn định đường huyết buổi sáng.',
    doctorTip: 'Không thêm đường tinh luyện; dùng vị ngọt tự nhiên từ quả mọng tươi.',
    image: 'https://images.unsplash.com/photo-1511690743698-d9d85f2fbf38?auto=format&fit=crop&w=700&q=80',
    ingredients: [
      { name: 'Yến mạch cán dẹt', amount: 50, unit: 'g', note: 'Nguyên chất không đường' },
      { name: 'Sữa hạt không đường', amount: 180, unit: 'ml', note: 'Hạnh nhân hoặc óc chó' },
      { name: 'Bơ chín cắt lát', amount: 40, unit: 'g', note: 'Chọn quả vừa mềm' },
      { name: 'Hạt chia hữu cơ', amount: 10, unit: 'g', note: 'Ngâm nở trước khi dùng' },
      { name: 'Việt quất tươi', amount: 30, unit: 'g', note: 'Rửa sạch để ráo' }
    ],
    steps: [
      { title: 'Ngâm nở yến mạch & hạt chia', detail: 'Cho yến mạch và hạt chia vào bát sữa hạt không đường, khuấy nhẹ và để nghỉ 5 phút.', durationMin: 5, tip: 'Ngâm trước giúp yến mạch mềm mịn nhanh hơn.' },
      { title: 'Nấu sánh trên lửa nhỏ', detail: 'Đổ hỗn hợp vào nồi đáy dày, đun lửa thật nhỏ và khuấy đều tay đến khi sánh mịn.', durationMin: 3, tip: 'Không đun sôi bùng để tránh tách béo sữa hạt.' },
      { title: 'Trình bày & thưởng thức', detail: 'Múc ra bát ấm, xếp lát bơ chín và rải việt quất tươi lên trên.', durationMin: 2, tip: 'Có thể rắc thêm chút bột quế để tăng hương thơm.' }
    ]
  },
  {
    id: 'r2',
    name: 'Cá Hồi Áp Chảo Măng Tây',
    mealSlot: 'Bữa trưa',
    kcal: 460,
    protein: 36,
    carbs: 22,
    fat: 24,
    timeMin: 18,
    difficulty: 'Trung bình',
    diets: ['Ít muối', 'Giàu đạm', 'Ít tinh bột'],
    shortDesc: 'Cung cấp Omega-3 dồi dào, tốt cho tim mạch và duy trì khối cơ.',
    doctorTip: 'Áp chảo bằng dầu ô-liu nguyên chất, chỉ nêm tiêu đen và nước cốt chanh tươi.',
    image: 'https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=700&q=80',
    ingredients: [
      { name: 'Phi lê cá hồi tươi', amount: 150, unit: 'g', note: 'Giữ nguyên phần da' },
      { name: 'Măng tây xanh', amount: 100, unit: 'g', note: 'Bỏ phần gốc già' },
      { name: 'Khoai lang luộc', amount: 80, unit: 'g', note: 'Cắt miếng vừa ăn' },
      { name: 'Dầu ô-liu nguyên chất', amount: 10, unit: 'ml', note: 'Ép lạnh' }
    ],
    steps: [
      { title: 'Thấm khô & ướp nhẹ cá hồi', detail: 'Thấm khô hai mặt cá, xát tiêu đen xay thô và vài giọt chanh vàng.', durationMin: 5, tip: 'Da cá khô giúp áp chảo giòn mà không cần nhiều dầu.' },
      { title: 'Áp chảo giòn mặt da', detail: 'Làm nóng chảo với dầu ô-liu, áp mặt da xuống trước ở lửa vừa đến khi cạnh cá chín 2/3.', durationMin: 4, tip: 'Không lật cá liên tục để giữ thớ thịt mọng nước.' },
      { title: 'Lật mặt & áp chảo măng tây', detail: 'Lật mặt cá thêm 2 phút rồi gắp ra nghỉ. Đảo nhanh măng tây và tỏi trên chính chảo đó.', durationMin: 3, tip: 'Măng tây chín tới giữ màu xanh tươi và giòn.' }
    ]
  },
  {
    id: 'r3',
    name: 'Ức Gà Cuộn Rau Củ Sốt Mè',
    mealSlot: 'Bữa tối',
    kcal: 380,
    protein: 34,
    carbs: 26,
    fat: 12,
    timeMin: 15,
    difficulty: 'Dễ',
    diets: ['Ít muối', 'Giàu đạm', 'Thanh đạm'],
    shortDesc: 'Bữa tối nhẹ bụng, ít chất béo bão hòa giúp ngủ ngon hơn.',
    doctorTip: 'Nên ăn trước giờ ngủ ít nhất 2,5 tiếng; hạn chế sốt đóng chai nhiều muối.',
    image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=700&q=80',
    ingredients: [
      { name: 'Ức gà bỏ da', amount: 140, unit: 'g', note: 'Thái lát dày 1.5 cm' },
      { name: 'Xà lách & dưa leo', amount: 100, unit: 'g', note: 'Ngâm nước mát cho giòn' },
      { name: 'Cà rốt bào sợi', amount: 40, unit: 'g', note: 'Bào sợi mảnh' },
      { name: 'Sốt mè rang giảm muối', amount: 15, unit: 'ml', note: 'Pha loãng nhẹ với nước ấm' }
    ],
    steps: [
      { title: 'Hấp ức gà cùng gừng tươi', detail: 'Xếp vài lát gừng dưới đáy xửng, hấp ức gà lửa vừa để thịt chín mềm ẩm.', durationMin: 10, tip: 'Hấp cách thủy giữ độ ẩm tốt hơn luộc trực tiếp.' },
      { title: 'Sơ chế rau củ giòn mát', detail: 'Rửa sạch xà lách, cắt dưa leo thành thanh dài và để thật ráo nước.', durationMin: 3, tip: 'Rau ráo giúp sốt mè bám đều.' },
      { title: 'Thái lát & rưới sốt mè', detail: 'Thái ngang thớ ức gà, xếp cùng rau củ và rưới nhẹ sốt mè rang.', durationMin: 2, tip: 'Cắt ngang thớ giúp miếng gà mềm dễ nhai.' }
    ]
  },
  {
    id: 'r4',
    name: 'Sữa Chua Hy Lạp Hạnh Nhân',
    mealSlot: 'Bữa phụ',
    kcal: 190,
    protein: 15,
    carbs: 14,
    fat: 8,
    timeMin: 5,
    difficulty: 'Rất dễ',
    diets: ['Ít muối', 'Giàu đạm', 'Thanh đạm'],
    shortDesc: 'Bổ sung lợi khuẩn tiêu hóa và năng lượng lành mạnh buổi chiều.',
    doctorTip: 'Chọn sữa chua Hy Lạp không đường và hạnh nhân rang mộc không muối.',
    image: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=700&q=80',
    ingredients: [
      { name: 'Sữa chua Hy Lạp không đường', amount: 120, unit: 'g', note: 'Để mát 4°C' },
      { name: 'Hạnh nhân rang mộc', amount: 15, unit: 'g', note: 'Đập dập nhẹ' },
      { name: 'Dâu tây tươi cắt lát', amount: 50, unit: 'g', note: 'Chọn quả chín đỏ' }
    ],
    steps: [
      { title: 'Tạo nền sữa chua', detail: 'Múc sữa chua Hy Lạp ra bát sứ lạnh, tán đều bề mặt.', durationMin: 2, tip: 'Giữ mát bát giúp sữa chua lâu chảy nước.' },
      { title: 'Xếp dâu & rắc hạt', detail: 'Xếp dâu tây cắt lát xen kẽ và rắc hạnh nhân ngay trước khi dùng.', durationMin: 3, tip: 'Chỉ rắc hạt lúc ăn để giữ độ giòn.' }
    ]
  },
  {
    id: 'r5',
    name: 'Bánh Mì Nguyên Cám Trứng Bơ',
    mealSlot: 'Bữa sáng',
    kcal: 360,
    protein: 18,
    carbs: 32,
    fat: 16,
    timeMin: 10,
    difficulty: 'Dễ',
    diets: ['Ít tinh bột', 'Giàu đạm'],
    shortDesc: 'Bữa sáng chỉ số GI thấp giúp đường huyết ổn định suốt buổi sáng.',
    doctorTip: 'Dùng bánh mì 100% nguyên cám, tránh dùng bơ thực vật.',
    image: 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=700&q=80',
    ingredients: [
      { name: 'Bánh mì nguyên cám', amount: 2, unit: 'lát', note: 'Độ dày 1.5 cm' },
      { name: 'Trứng gà ta', amount: 1, unit: 'quả', note: 'Trứng tươi' },
      { name: 'Bơ nghiền', amount: 50, unit: 'g', note: 'Trộn tiêu & chanh' }
    ],
    steps: [
      { title: 'Nướng giòn bánh mì', detail: 'Nướng 2 lát bánh mì vàng nhẹ mặt ngoài.', durationMin: 2, tip: 'Bánh giòn giúp lớp bơ không làm ỉu bánh.' },
      { title: 'Áp chảo trứng không dầu', detail: 'Ốp la trứng lửa nhỏ trên chảo chống dính không dầu, đậy nắp 1 phút.', durationMin: 5, tip: 'Đậy nắp giúp mặt trứng chín hồng đẹp.' },
      { title: 'Phết bơ & thưởng thức', detail: 'Phết bơ nghiền lên bánh, đặt trứng lên trên và rắc chút tiêu đen.', durationMin: 3, tip: 'Dùng ngay khi còn ấm.' }
    ]
  },
  {
    id: 'r6',
    name: 'Cơm Gạo Lứt Tôm Hấp Bông Cải',
    mealSlot: 'Bữa trưa',
    kcal: 420,
    protein: 32,
    carbs: 44,
    fat: 9,
    timeMin: 20,
    difficulty: 'Trung bình',
    diets: ['Ít muối', 'Giàu đạm', 'Thanh đạm'],
    shortDesc: 'Cân bằng hoàn hảo tinh bột chậm, đạm sạch và vitamin rau xanh.',
    doctorTip: 'Hấp bông cải vừa chín tới 4 phút để giữ tối đa vitamin C và độ giòn.',
    image: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=700&q=80',
    ingredients: [
      { name: 'Cơm gạo lứt chín', amount: 120, unit: 'g', note: 'Gạo lứt huyết rồng' },
      { name: 'Tôm sú tươi bóc vỏ', amount: 130, unit: 'g', note: 'Rút chỉ lưng sạch' },
      { name: 'Bông cải xanh', amount: 120, unit: 'g', note: 'Tách nhánh vừa ăn' }
    ],
    steps: [
      { title: 'Ướp tôm với gừng sợi', detail: 'Rửa sạch tôm, thấm khô và trộn cùng gừng thái sợi.', durationMin: 5, tip: 'Gừng giúp khử tanh tự nhiên.' },
      { title: 'Hấp tôm & bông cải', detail: 'Hấp tôm 6 phút, thêm bông cải vào tầng trên hấp 4 phút cuối.', durationMin: 10, tip: 'Không hấp quá lâu khiến tôm bị khô.' },
      { title: 'Dọn cơm gạo lứt nóng', detail: 'Xới cơm gạo lứt ra bát, xếp tôm và bông cải xanh bên cạnh.', durationMin: 5, tip: 'Nhai kỹ cơm gạo lứt giúp no lâu.' }
    ]
  },
  {
    id: 'r7',
    name: 'Canh Bí Đỏ Đậu Hũ Non Thanh Đạm',
    mealSlot: 'Bữa tối',
    kcal: 290,
    protein: 16,
    carbs: 34,
    fat: 8,
    timeMin: 15,
    difficulty: 'Rất dễ',
    diets: ['Ít muối', 'Thanh đạm'],
    shortDesc: 'Món canh ấm áp, ít natri phù hợp người cần kiểm soát huyết áp.',
    doctorTip: 'Vị ngọt tự nhiên từ bí đỏ giúp giảm tối đa lượng muối nêm nếm.',
    image: 'https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=700&q=80',
    ingredients: [
      { name: 'Bí đỏ gọt vỏ cắt khối', amount: 180, unit: 'g', note: 'Bí hồ lô dẻo ngọt' },
      { name: 'Đậu hũ non', amount: 120, unit: 'g', note: 'Cắt khối vuông 2 cm' },
      { name: 'Hành lá & ngò rí', amount: 15, unit: 'g', note: 'Thái nhỏ' }
    ],
    steps: [
      { title: 'Ninh mềm bí đỏ', detail: 'Nấu bí đỏ với 400ml nước lọc trên lửa vừa đến khi chín mềm.', durationMin: 10, tip: 'Dùng nước lọc sạch giúp vị canh thanh nhẹ.' },
      { title: 'Thả đậu hũ non', detail: 'Thả nhẹ đậu hũ non vào nồi, đun liu riu 3 phút rồi tắt bếp, rắc hành ngò.', durationMin: 5, tip: 'Không khuấy mạnh để giữ nguyên khối đậu hũ.' }
    ]
  },
  {
    id: 'r8',
    name: 'Salad Cá Ngừ Trứng Luộc',
    mealSlot: 'Bữa trưa',
    kcal: 370,
    protein: 35,
    carbs: 18,
    fat: 15,
    timeMin: 12,
    difficulty: 'Dễ',
    diets: ['Ít tinh bột', 'Giàu đạm', 'Ít muối'],
    shortDesc: 'Bữa trưa giàu đạm, ít tinh bột tinh chế, chế biến nhanh gọn.',
    doctorTip: 'Chọn cá ngừ ngâm nước lọc thay vì ngâm dầu để kiểm soát năng lượng.',
    image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=700&q=80',
    ingredients: [
      { name: 'Cá ngừ ngâm nước lọc', amount: 120, unit: 'g', note: 'Chắt ráo nước' },
      { name: 'Trứng gà luộc', amount: 1, unit: 'quả', note: 'Luộc 8 phút lòng đào' },
      { name: 'Rau xà lách hỗn hợp', amount: 120, unit: 'g', note: 'Rửa sạch để ráo' }
    ],
    steps: [
      { title: 'Luộc trứng lòng đào', detail: 'Luộc trứng 8 phút rồi ngâm ngay vào nước lạnh để dễ bóc vỏ.', durationMin: 8, tip: 'Ngâm nước lạnh giúp lòng đỏ giữ màu vàng tươi.' },
      { title: 'Trộn rau & bày cá ngừ', detail: 'Trộn nhẹ rau với dầu ô-liu chanh, bày cá ngừ và trứng bổ múi cau lên trên.', durationMin: 4, tip: 'Chỉ trộn sốt ngay trước khi ăn.' }
    ]
  }
];

const MEAL_PLAN_TEMPLATES = [
  { id: 'tpl1', name: 'Lộ trình Giảm cân Lành mạnh (1.370 kcal)', desc: 'Giàu đạm sạch, ít tinh bột tinh chế.', recipeIds: ['r1', 'r2', 'r3', 'r4'] },
  { id: 'tpl2', name: 'Lộ trình Ổn định Đường huyết Low-GI (1.210 kcal)', desc: 'Ưu tiên tinh bột chậm, chất xơ hòa tan.', recipeIds: ['r5', 'r8', 'r7', 'r4'] },
  { id: 'tpl3', name: 'Lộ trình Thanh đạm Tim mạch DASH (1.240 kcal)', desc: 'Giảm natri, bổ sung kali tốt cho huyết áp.', recipeIds: ['r1', 'r6', 'r7', 'r4'] }
];

const INITIAL_PATIENTS = [
  {
    id: 'p1',
    name: 'Nguyễn Minh Anh',
    age: 29,
    gender: 'Nữ',
    bloodType: 'O+',
    heightCm: 170,
    diagnosis: 'Giảm cân lành mạnh',
    doctorId: 'd1',
    compliance: 92,
    prescriptionStatus: 'Đang áp dụng',
    prescriptionRecipeIds: ['r1', 'r2', 'r3', 'r4'],
    doctorNote: 'Duy trì uống đủ 2.000 ml nước mỗi ngày, ăn rau trước tinh bột và kết thúc bữa tối trước 19h30.',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80',
    waterMl: 1250,
    weightKg: 62.4,
    bp: { sys: 118, dia: 76 },
    glucose: { value: 5.4, context: 'Lúc đói' },
    hr: 72,
    messages: [
      { id: 'm1', sender: 'doctor', time: '09:15', text: 'Chào Minh Anh, cân nặng sáng nay 62.4 kg rất tốt. Em duy trì uống thêm nước chiều nay nhé!' },
      { id: 'm2', sender: 'patient', time: '09:22', text: 'Dạ em cảm ơn bác sĩ! Món cá hồi măng tây trưa nay dễ làm và rất ngon ạ.' }
    ]
  },
  {
    id: 'p2',
    name: 'Trần Hoàng Nam',
    age: 46,
    gender: 'Nam',
    bloodType: 'A+',
    heightCm: 173,
    diagnosis: 'Tiền đái tháo đường',
    doctorId: 'd1',
    compliance: 78,
    prescriptionStatus: 'Đang áp dụng',
    prescriptionRecipeIds: ['r5', 'r8', 'r7', 'r4'],
    doctorNote: 'Kiểm tra đường huyết sau ăn 2 giờ, hạn chế trái cây quá ngọt vào buổi tối.',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
    waterMl: 1600,
    weightKg: 76.2,
    bp: { sys: 134, dia: 86 },
    glucose: { value: 8.4, context: 'Sau ăn 2h' },
    hr: 79,
    messages: [
      { id: 'm3', sender: 'doctor', time: '10:05', text: 'Anh Nam lưu ý đường huyết sau ăn 2h hôm qua 8.4 mmol/L hơi cao, tối nay giảm bớt tinh bột nhé.' },
      { id: 'm4', sender: 'patient', time: '10:18', text: 'Vâng bác sĩ, tối nay tôi sẽ ăn canh bí đỏ đậu hũ non theo thực đơn ạ.' }
    ]
  },
  {
    id: 'p3',
    name: 'Lê Thu Hà',
    age: 54,
    gender: 'Nữ',
    bloodType: 'B+',
    heightCm: 158,
    diagnosis: 'Tăng huyết áp độ 1',
    doctorId: 'd2',
    compliance: 88,
    prescriptionStatus: 'Đang áp dụng',
    prescriptionRecipeIds: ['r1', 'r6', 'r7', 'r4'],
    doctorNote: 'Giảm lượng muối dưới 5g/ngày, đo huyết áp sáng và tối đều đặn.',
    avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=200&q=80',
    waterMl: 1750,
    weightKg: 58.6,
    bp: { sys: 142, dia: 92 },
    glucose: { value: 5.8, context: 'Lúc đói' },
    hr: 76,
    messages: [
      { id: 'm5', sender: 'doctor', time: '08:40', text: 'Cô Hà nhớ đo lại huyết áp sau khi nghỉ ngơi 10 phút và báo cháu nhé.' }
    ]
  }
];

const INITIAL_INTAKES = [
  {
    id: 'in1',
    name: 'Đặng Minh Quân',
    age: 38,
    gender: 'Nam',
    heightCm: 172,
    weightKg: 81.0,
    bmi: 27.4,
    conditions: ['Gan nhiễm mỡ', 'Rối loạn mỡ máu'],
    allergies: 'Không có',
    goal: 'Giảm 8 kg và đưa men gan về ngưỡng an toàn',
    submittedAt: 'Hôm nay, 09:20',
    status: 'Chờ tiếp nhận'
  },
  {
    id: 'in2',
    name: 'Võ Ngọc Bích',
    age: 31,
    gender: 'Nữ',
    heightCm: 162,
    weightKg: 65.0,
    bmi: 24.8,
    conditions: ['Thừa cân nhẹ'],
    allergies: 'Hải sản có vỏ (tôm, cua)',
    goal: 'Xây dựng thực đơn ít muối dễ mang đi làm',
    submittedAt: 'Hôm nay, 10:45',
    status: 'Chờ tiếp nhận'
  }
];

const INITIAL_PROPOSED_FOODS = [
  {
    id: 'pf1',
    name: 'Cháo Yến Mạch Cá Lóc Gừng',
    mealSlot: 'Bữa sáng',
    kcal: 330,
    protein: 26,
    carbs: 38,
    fat: 7,
    timeMin: 20,
    difficulty: 'Trung bình',
    proposedBy: 'BS. Lê Thảo Vy',
    shortDesc: 'Món cháo ấm bụng, dễ tiêu hóa và giàu đạm cá đồng.',
    doctorTip: 'Nấu cùng gừng sợi khử tanh và không dùng hành phi nhiều dầu.',
    image: 'https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=700&q=80',
    ingredients: [
      { name: 'Yến mạch nguyên chất', amount: 45, unit: 'g', note: 'Ngâm nở 5 phút' },
      { name: 'Phi lê cá lóc', amount: 100, unit: 'g', note: 'Lọc sạch xương' }
    ],
    steps: [
      { title: 'Luộc cá lóc cùng gừng', detail: 'Hấp hoặc luộc cá lóc với gừng đến khi chín mềm rồi tách miếng.', durationMin: 10, tip: 'Giữ nước luộc cá để nấu cháo ngọt tự nhiên.' },
      { title: 'Nấu cháo yến mạch', detail: 'Cho yến mạch vào nước dùng cá đun lửa nhỏ 8 phút, thêm cá lóc và hành ngò.', durationMin: 8, tip: 'Dùng nóng vào buổi sáng.' }
    ]
  }
];

const INITIAL_USERS = [
  { id: 'u1', name: 'Nguyễn Minh Anh', email: 'minhanh@nutricare.vn', role: 'Bệnh nhân', status: 'Hoạt động' },
  { id: 'u2', name: 'BS. Trần Minh Khôi', email: 'khoi.bs@nutricare.vn', role: 'Bác sĩ', status: 'Hoạt động' },
  { id: 'u3', name: 'BS. Lê Thảo Vy', email: 'vy.bs@nutricare.vn', role: 'Bác sĩ', status: 'Hoạt động' },
  { id: 'u4', name: 'PGS.TS. Nguyễn Hoàng Nam', email: 'truongkhoa@nutricare.vn', role: 'Trưởng khoa', status: 'Hoạt động' },
  { id: 'u5', name: 'Phạm Kiến Văn', email: 'kien.pham@nutricare.vn', role: 'Bệnh nhân', status: 'Đang khóa' },
  { id: 'u6', name: 'Lê Trần Quang Thắng', email: 'admin@nutricare.vn', role: 'Admin', status: 'Hoạt động', isSelf: true }
];

const INITIAL_AUDIT_LOGS = [
  { id: 'a1', time: '14:42', actor: 'BS. Trần Minh Khôi', action: 'Cập nhật thực đơn hôm nay cho Nguyễn Minh Anh', category: 'Thực đơn' },
  { id: 'a2', time: '13:15', actor: 'PGS.TS. Nguyễn Hoàng Nam', action: 'Phân công bệnh nhân Lê Thu Hà cho BS. Lê Thảo Vy', category: 'Phân công' },
  { id: 'a3', time: '11:05', actor: 'Lê Trần Quang Thắng', action: 'Khóa tạm thời tài khoản kien.pham@nutricare.vn', category: 'Tài khoản' }
];

// Đánh giá trạng thái chỉ số sinh hiệu trung thực (P0: không hardcode màu xanh)
function getBmiMeta(bmiVal) {
  const n = Number(bmiVal);
  if (n < 18.5) return { label: `BMI ${n} • Thiếu cân`, tone: 'amber' };
  if (n >= 25) return { label: `BMI ${n} • Thừa cân`, tone: 'red' };
  if (n >= 23) return { label: `BMI ${n} • Hơi cao`, tone: 'amber' };
  return { label: `BMI ${n} • Bình thường`, tone: 'green' };
}

function getBpMeta(sys, dia, sysThreshold = 140) {
  if (sys >= sysThreshold || dia >= 90) return { label: 'Cao', tone: 'red' };
  if (sys >= 130 || dia >= 85) return { label: 'Hơi cao', tone: 'amber' };
  return { label: 'Bình thường', tone: 'green' };
}

function getGlucoseMeta(val, context, threshold = 7.8) {
  const n = Number(val);
  if (context === 'Lúc đói') {
    if (n >= 7.0) return { label: 'Cao', tone: 'red' };
    if (n >= 5.6) return { label: 'Hơi cao', tone: 'amber' };
    return { label: 'Bình thường', tone: 'green' };
  }
  if (n >= threshold) return { label: 'Cao', tone: 'red' };
  if (n >= 7.0) return { label: 'Hơi cao', tone: 'amber' };
  return { label: 'Bình thường', tone: 'green' };
}

function getHrMeta(bpm) {
  const n = Number(bpm);
  if (n > 100 || n < 50) return { label: 'Bất thường', tone: 'red' };
  if (n > 90) return { label: 'Hơi nhanh', tone: 'amber' };
  return { label: 'Bình thường', tone: 'green' };
}

function StatusBadge({ label, tone }) {
  const styles = {
    green: 'bg-[#E6F4EE] text-[#14533C] border-[#B7DFCE]',
    amber: 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]',
    red: 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]'
  };
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${styles[tone] || styles.green}`}>
      {tone === 'green' ? (
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
      ) : (
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
      )}
      <span>{label}</span>
    </span>
  );
}

// ============================================================================
// 2. COMPONENT HỖ TRỢ HIỂN THỊ, CUỘN, GÕ CHỮ & BIỂU ĐỒ XU HƯỚNG
// ============================================================================
function SmartImage({ src, alt, className = '' }) {
  const [imgSrc, setImgSrc] = useState(src);
  useEffect(() => { setImgSrc(src); }, [src]);
  return (
    <img
      src={imgSrc}
      alt={alt}
      className={className}
      onError={() =>
        setImgSrc(`https://placehold.co/600x450/EFE8D8/1E5F54?text=${encodeURIComponent(alt || 'NutriCare')}`)
      }
    />
  );
}

function ScrollReveal({ children, className = '', delay = 0 }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.unobserve(el);
        }
      },
      { threshold: 0.12 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-out ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
      } ${className}`}
    >
      {children}
    </div>
  );
}

function TypingHeading({ textPrefix, textItalic }) {
  const ref = useRef(null);
  const fullText = `${textPrefix} ${textItalic}`;
  const [count, setCount] = useState(0);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setStarted(true);
      setCount(fullText.length);
      return;
    }
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setStarted(true);
          observer.unobserve(el);
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [fullText.length]);

  useEffect(() => {
    if (!started || count >= fullText.length) return;
    const timer = setTimeout(() => setCount((c) => c + 1), 34);
    return () => clearTimeout(timer);
  }, [started, count, fullText.length]);

  const shownPrefix = fullText.slice(0, Math.min(count, textPrefix.length));
  const shownItalic = count > textPrefix.length ? fullText.slice(textPrefix.length + 1, count) : '';

  return (
    <h2
      ref={ref}
      className="text-3xl sm:text-5xl lg:text-[52px] font-light text-[#FAF6EE] tracking-[-0.02em] leading-[1.22] min-h-[120px]"
    >
      <span>{shownPrefix}</span>
      {shownItalic && (
        <>
          <br />
          <span className="italic text-[#A7DFCE]">{shownItalic}</span>
        </>
      )}
      {count < fullText.length && (
        <span className="inline-block w-[3px] h-[0.9em] bg-[#A7DFCE] ml-1 align-middle animate-pulse" />
      )}
    </h2>
  );
}

function MiniTrendSparkline({ values = [], unit = '' }) {
  if (!values.length) return null;
  const chronological = [...values].reverse();
  const min = Math.min(...chronological);
  const max = Math.max(...chronological);
  const span = Math.max(0.1, max - min);
  const pts = chronological.map((v, i) => {
    const x = chronological.length === 1 ? 120 : 16 + (i / (chronological.length - 1)) * 208;
    const y = 52 - ((v - min) / span) * 34;
    return { x, y, v };
  });
  const pathD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

  return (
    <div className="p-3.5 rounded-2xl bg-[#F3EDE0] border border-[#E2DAC7]">
      <div className="flex items-center justify-between text-xs font-semibold text-[#4A5D58] mb-1">
        <span>Xu hướng gần đây</span>
        <span>
          Thấp nhất {min}{unit} • Cao nhất {max}{unit}
        </span>
      </div>
      <svg viewBox="0 0 240 66" className="w-full h-16" fill="none">
        <path d={pathD} stroke="#1E5F54" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        {pts.map((p, idx) => (
          <circle key={idx} cx={p.x} cy={p.y} r="4" fill="#FAF6EE" stroke="#1E5F54" strokeWidth="2.5" />
        ))}
      </svg>
    </div>
  );
}

// ============================================================================
// 3. ĐỒ HỌA SVG TRỰC QUAN (LY NƯỚC, 4 THIẾT BỊ SINH HIỆU, INSPACE ĐÊM ↔ SÁNG)
// ============================================================================
function InteractiveWaterGlass({ currentMl, goalMl = 2000 }) {
  const pct = Math.min(1, Math.max(0, currentMl / goalMl));
  const waterTopY = 278 - pct * 238;
  const isFull = currentMl >= goalMl;

  return (
    <div className="relative flex flex-col items-center">
      <svg viewBox="0 0 220 300" className="w-48 h-64" fill="none" aria-label={`Ly nước đã uống ${currentMl} trên ${goalMl} ml`}>
        <defs>
          <clipPath id="water-glass-clip">
            <path d="M40 30 L180 30 L162 274 C161 284 152 290 142 290 L78 290 C68 290 59 284 58 274 Z" />
          </clipPath>
        </defs>
        <path
          d="M40 30 L180 30 L162 274 C161 284 152 290 142 290 L78 290 C68 290 59 284 58 274 Z"
          fill="#F3EDE0"
          stroke={isFull ? '#1E5F54' : '#C6D8D2'}
          strokeWidth="5"
        />
        <g clipPath="url(#water-glass-clip)">
          <g style={{ transform: `translateY(${waterTopY}px)`, transition: 'transform 700ms cubic-bezier(0.22, 1, 0.36, 1)' }}>
            <path
              d="M-120 8 Q-55 -6 10 8 T140 8 T270 8 T400 8 L400 300 L-120 300 Z"
              fill="#1E5F54"
              opacity="0.9"
              className="nc-wave-slow"
            />
            <path
              d="M-120 14 Q-50 26 15 14 T145 14 T275 14 T405 14 L405 300 L-120 300 Z"
              fill="#3A8F7E"
              opacity="0.55"
              className="nc-wave-fast"
            />
            {pct > 0.15 && (
              <>
                <circle cx="88" cy="78" r="5" fill="#FAF6EE" opacity="0.4" className="nc-bubble" />
                <circle cx="132" cy="116" r="4" fill="#FAF6EE" opacity="0.45" className="nc-bubble-delay" />
              </>
            )}
          </g>
        </g>
        {[
          { y: 52, label: '2000' },
          { y: 112, label: '1500' },
          { y: 172, label: '1000' },
          { y: 232, label: '500' }
        ].map((mark) => (
          <g key={mark.label}>
            <line x1="162" y1={mark.y} x2="176" y2={mark.y} stroke="#4A5D58" strokeWidth="2" />
            <text x="181" y={mark.y + 4} fill="#364A45" fontSize="12" fontWeight="700">
              {mark.label}
            </text>
          </g>
        ))}
      </svg>

      {isFull && (
        <div className="mt-2 px-4 py-1.5 rounded-full bg-[#1E5F54] text-white text-xs font-bold">
          Đầy ly — Đã uống đủ nước hôm nay
        </div>
      )}
    </div>
  );
}

// 4 THẺ SINH HIỆU ĐẶC TRƯNG ĐỒNG BỘ PHONG CÁCH CAO CẤP (CÂN NẶNG, HUYẾT ÁP, ĐƯỜNG HUYẾT, NHỊP TIM)
function buildMiniSparkline(values = [], width = 140, height = 36) {
  const nums = values.slice(0, 6).reverse().map(Number).filter((n) => !isNaN(n));
  if (nums.length < 2) return { path: 'M4 22 L136 22', last: { x: 136, y: 22 } };
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const span = Math.max(0.1, max - min);
  const pts = nums.map((v, i) => ({
    x: 4 + (i / (nums.length - 1)) * (width - 8),
    y: height - 6 - ((v - min) / span) * (height - 12)
  }));
  return {
    path: pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' '),
    last: pts[pts.length - 1]
  };
}

function DarkWeightCard({ weightKg, bmi, deltaKg = -0.7, targetKg = 58.0, bmiMeta, history = [] }) {
  const clampedBmi = Math.min(32, Math.max(15, Number(bmi) || 21.5));
  const angle = -72 + ((clampedBmi - 15) / 17) * 144;
  const spark = buildMiniSparkline(history);

  return (
    <div className="relative rounded-[24px] bg-[#0F2420] text-[#FAF6EE] overflow-hidden border border-[#244A42] text-left w-full p-5 h-full flex flex-col justify-between transition-all hover:border-[#3A8F7E] group">
      <div className="flex items-center justify-between mb-3 gap-2">
        <span className="text-sm font-bold text-[#FAF6EE]">Cân nặng & BMI</span>
        <StatusBadge label={bmiMeta.label} tone={bmiMeta.tone} />
      </div>

      <div className="relative flex items-center justify-between gap-3">
        {/* Đồ họa mặt cân sức khỏe 3D đặc trưng với kim BMI xoay mượt */}
        <div className="relative w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center shrink-0">
          <div className="absolute inset-4 rounded-full bg-[#3A8F7E]/25 blur-xl" />
          <svg viewBox="0 0 200 200" className="relative w-full h-full" fill="none">
            <rect x="20" y="20" width="160" height="160" rx="38" fill="#173832" stroke="#3A8F7E" strokeWidth="4" />
            <rect x="34" y="34" width="132" height="132" rx="28" fill="#0D1F1B" stroke="#26544B" strokeWidth="2" />
            {/* Cung chia vạch BMI */}
            <path d="M52 126 A54 54 0 0 1 148 126" stroke="#244A42" strokeWidth="12" strokeLinecap="round" />
            <path d="M52 126 A54 54 0 0 1 82 78" stroke="#F59E0B" strokeWidth="10" strokeLinecap="round" opacity="0.85" />
            <path d="M84 77 A54 54 0 0 1 124 79" stroke="#10B981" strokeWidth="10" strokeLinecap="round" />
            <path d="M126 81 A54 54 0 0 1 148 126" stroke="#EF4444" strokeWidth="10" strokeLinecap="round" opacity="0.85" />
            {/* Kim chỉ BMI */}
            <g
              style={{
                transform: `rotate(${angle}deg)`,
                transformOrigin: '100px 124px',
                transition: 'transform 750ms cubic-bezier(0.34, 1.56, 0.64, 1)'
              }}
            >
              <line x1="100" y1="124" x2="100" y2="72" stroke="#FAF6EE" strokeWidth="4.5" strokeLinecap="round" />
              <circle cx="100" cy="72" r="3.5" fill="#4ADE80" />
            </g>
            <circle cx="100" cy="124" r="9" fill="#FAF6EE" />
            <circle cx="100" cy="124" r="4" fill="#123832" />
            <text x="100" y="154" textAnchor="middle" fill="#A7DFCE" fontSize="13" fontWeight="700">
              BMI {bmi}
            </text>
          </svg>
        </div>

        {/* Thẻ kem nổi hiển thị số cân lớn & đường xu hướng */}
        <div className="bg-[#FAF6EE] text-[#123832] rounded-[20px] p-4 shadow-lg w-44 shrink-0">
          <div className="text-xs font-semibold text-[#4A5D58]">Cân nặng (WT)</div>
          <svg viewBox="0 0 140 36" className="w-full h-9 my-1" fill="none">
            <path d={spark.path} stroke="#B7DFCE" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <path d={spark.path} stroke="#1E5F54" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={spark.last.x} cy={spark.last.y} r="4.5" fill="#1E5F54" />
          </svg>
          <div className="text-2xl font-extrabold tracking-tight text-[#123832] tabular-nums">
            {Number(weightKg).toFixed(1)} <span className="text-sm font-bold text-[#4A5D58]">kg</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 mt-4">
        <div className="rounded-2xl bg-white/10 border border-white/15 p-3">
          <div className="text-xs text-[#D5EFE6]">Thay đổi tuần</div>
          <div className="text-base font-bold text-[#4ADE80] mt-0.5 tabular-nums">
            {deltaKg > 0 ? `+${deltaKg}` : deltaKg} kg
          </div>
        </div>
        <div className="rounded-2xl bg-white/10 border border-white/15 p-3">
          <div className="text-xs text-[#D5EFE6]">Mục tiêu</div>
          <div className="text-base font-bold text-white mt-0.5 tabular-nums">{targetKg.toFixed(1)} kg</div>
        </div>
      </div>
      <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-xs font-bold text-[#A7DFCE] group-hover:text-white transition">
        <span>Xem lịch sử & xu hướng</span>
        <span className="px-2.5 py-1 rounded-full bg-white/10">+ Nhập chỉ số</span>
      </div>
    </div>
  );
}

function DarkBloodPressureCard({ sys, dia, bpMeta }) {
  const mapVal = Math.round((Number(sys) + 2 * Number(dia)) / 3);
  const pulsePressure = Number(sys) - Number(dia);
  const pointerPct = bpMeta.tone === 'red' ? 84 : bpMeta.tone === 'amber' ? 50 : 18;

  return (
    <div className="relative rounded-[24px] bg-[#0F2420] text-[#FAF6EE] overflow-hidden border border-[#244A42] text-left w-full p-5 h-full flex flex-col justify-between transition-all hover:border-[#3A8F7E] group">
      <div className="flex items-center justify-between mb-3 gap-2">
        <span className="text-sm font-bold text-[#FAF6EE]">Huyết áp</span>
        <StatusBadge label={bpMeta.label} tone={bpMeta.tone} />
      </div>

      <div className="relative flex items-center justify-between gap-3">
        {/* Đồ họa áp kế & vòng bít huyết áp đặc trưng */}
        <div className="relative w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center shrink-0">
          <div className="absolute inset-4 rounded-full bg-[#38BDF8]/15 blur-xl" />
          <svg viewBox="0 0 200 200" className="relative w-full h-full" fill="none">
            <circle cx="100" cy="100" r="76" fill="#173832" stroke="#3A8F7E" strokeWidth="4" />
            <circle cx="100" cy="100" r="62" fill="#0D1F1B" stroke="#244A42" strokeWidth="2" />
            <path d="M56 132 A52 52 0 1 1 144 132" stroke="#1E4B42" strokeWidth="8" strokeLinecap="round" />
            <path d="M56 132 A52 52 0 0 1 106 48" stroke="#38BDF8" strokeWidth="8" strokeLinecap="round" />
            <text x="100" y="96" textAnchor="middle" fill="#FAF6EE" fontSize="24" fontWeight="800">
              {sys}
            </text>
            <line x1="76" y1="106" x2="124" y2="106" stroke="#3A8F7E" strokeWidth="2" />
            <text x="100" y="130" textAnchor="middle" fill="#A7DFCE" fontSize="22" fontWeight="700">
              {dia}
            </text>
            <text x="100" y="150" textAnchor="middle" fill="#7FB5A8" fontSize="11" fontWeight="700">
              mmHg
            </text>
          </svg>
        </div>

        {/* Thẻ kem nổi hiển thị SYS/DIA + thanh vùng ngưỡng */}
        <div className="bg-[#FAF6EE] text-[#123832] rounded-[20px] p-4 shadow-lg w-44 shrink-0">
          <div className="text-xs font-semibold text-[#4A5D58]">Huyết áp (BP)</div>
          <div className="text-2xl font-extrabold tracking-tight text-[#123832] mt-1 tabular-nums">
            {sys}/{dia}
          </div>
          <div className="mt-3 relative">
            <div className="grid grid-cols-3 gap-1 h-2 rounded-full overflow-hidden">
              <div className="bg-[#10B981]" />
              <div className="bg-[#F59E0B]" />
              <div className="bg-[#EF4444]" />
            </div>
            <div
              className="w-2.5 h-2.5 rounded-full bg-[#123832] border-2 border-[#FAF6EE] absolute -top-0.5 transition-all duration-500"
              style={{ left: `calc(${pointerPct}% - 5px)` }}
            />
          </div>
          <div className="text-[11px] font-semibold text-[#4A5D58] mt-2">Đơn vị: mmHg</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 mt-4">
        <div className="rounded-2xl bg-white/10 border border-white/15 p-3">
          <div className="text-xs text-[#D5EFE6]">Hiệu áp (PP)</div>
          <div className="text-base font-bold text-white mt-0.5 tabular-nums">{pulsePressure} mmHg</div>
        </div>
        <div className="rounded-2xl bg-white/10 border border-white/15 p-3">
          <div className="text-xs text-[#D5EFE6]">Trung bình MAP</div>
          <div className="text-base font-bold text-white mt-0.5 tabular-nums">{mapVal} mmHg</div>
        </div>
      </div>
      <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-xs font-bold text-[#A7DFCE] group-hover:text-white transition">
        <span>Xem lịch sử & xu hướng</span>
        <span className="px-2.5 py-1 rounded-full bg-white/10">+ Nhập chỉ số</span>
      </div>
    </div>
  );
}

function DarkGlucoseCard({ value, context, glucoseMeta, threshold = 7.8, history = [] }) {
  const fillRatio = Math.min(1, Math.max(0.15, Number(value) / 11));
  const dropFillColor = glucoseMeta.tone === 'red' ? '#EF4444' : glucoseMeta.tone === 'amber' ? '#F59E0B' : '#34D399';
  const safeThreshold = context === 'Lúc đói' ? 5.6 : threshold;
  const spark = buildMiniSparkline(history);

  return (
    <div className="relative rounded-[24px] bg-[#0F2420] text-[#FAF6EE] overflow-hidden border border-[#244A42] text-left w-full p-5 h-full flex flex-col justify-between transition-all hover:border-[#3A8F7E] group">
      <div className="flex items-center justify-between mb-3 gap-2">
        <span className="text-sm font-bold text-[#FAF6EE]">Đường huyết</span>
        <StatusBadge label={glucoseMeta.label} tone={glucoseMeta.tone} />
      </div>

      <div className="relative flex items-center justify-between gap-3">
        {/* Đồ họa giọt máu & vòng đo đường huyết đặc trưng */}
        <div className="relative w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center shrink-0">
          <div className="absolute inset-4 rounded-full bg-[#F59E0B]/15 blur-xl" />
          <svg viewBox="0 0 200 200" className="relative w-full h-full" fill="none">
            <circle cx="100" cy="100" r="72" stroke="#1E4B42" strokeWidth="10" />
            <circle
              cx="100"
              cy="100"
              r="72"
              stroke={dropFillColor}
              strokeWidth="10"
              strokeDasharray={`${Math.round(fillRatio * 452)} 452`}
              strokeLinecap="round"
              transform="rotate(-90 100 100)"
            />
            <path
              d="M100 44 C100 44 136 90 136 116 A36 36 0 0 1 64 116 C64 90 100 44 100 44 Z"
              fill="#DC2626"
            />
            <path
              d="M84 112 C84 124 91 133 102 136"
              stroke="#FCA5A5"
              strokeWidth="4.5"
              strokeLinecap="round"
              opacity="0.65"
            />
          </svg>
        </div>

        {/* Thẻ kem nổi hiển thị mmol/L */}
        <div className="bg-[#FAF6EE] text-[#123832] rounded-[20px] p-4 shadow-lg w-44 shrink-0">
          <div className="text-xs font-semibold text-[#4A5D58]">Đường huyết (BG)</div>
          <svg viewBox="0 0 140 36" className="w-full h-9 my-1" fill="none">
            <path d={spark.path} stroke="#FDE68A" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <path d={spark.path} stroke="#D97706" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={spark.last.x} cy={spark.last.y} r="4.5" fill="#D97706" />
          </svg>
          <div className="text-2xl font-extrabold tracking-tight text-[#123832] tabular-nums">
            {Number(value).toFixed(1)} <span className="text-xs font-bold text-[#4A5D58]">mmol/L</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 mt-4">
        <div className="rounded-2xl bg-white/10 border border-white/15 p-3">
          <div className="text-xs text-[#D5EFE6]">Thời điểm đo</div>
          <div className="text-base font-bold text-white mt-0.5 truncate">{context}</div>
        </div>
        <div className="rounded-2xl bg-white/10 border border-white/15 p-3">
          <div className="text-xs text-[#D5EFE6]">Ngưỡng an toàn</div>
          <div className="text-base font-bold text-white mt-0.5 tabular-nums">&lt; {safeThreshold} mmol/L</div>
        </div>
      </div>
      <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-xs font-bold text-[#A7DFCE] group-hover:text-white transition">
        <span>Xem lịch sử & xu hướng</span>
        <span className="px-2.5 py-1 rounded-full bg-white/10">+ Nhập chỉ số</span>
      </div>
    </div>
  );
}

function DarkAnatomicalHeartCard({ bpm, compact = false }) {
  const rrInterval = Math.round(60000 / Math.max(40, Number(bpm) || 72));
  const hrMeta = getHrMeta(bpm);

  return (
    <div
      className={`relative rounded-[24px] bg-[#0F2420] text-[#FAF6EE] overflow-hidden border border-[#244A42] text-left w-full h-full flex flex-col justify-between transition-all hover:border-[#3A8F7E] group ${
        compact ? 'p-5' : 'p-6'
      }`}
    >
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-bold text-[#FAF6EE]">Nhịp tim</span>
        <StatusBadge label={hrMeta.label} tone={hrMeta.tone} />
      </div>

      <div className="relative flex items-center justify-between gap-3">
        <div className="relative w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center shrink-0">
          <div className="absolute inset-4 rounded-full bg-[#EF4444]/20 blur-xl nc-heartbeat" />
          <svg viewBox="0 0 200 200" className="relative w-full h-full nc-heartbeat" fill="none">
            <path d="M90 54 C90 22, 128 22, 134 52" stroke="#DC2626" strokeWidth="18" strokeLinecap="round" />
            <path d="M98 30 L94 12" stroke="#EF4444" strokeWidth="9" strokeLinecap="round" />
            <path d="M114 26 L118 10" stroke="#EF4444" strokeWidth="9" strokeLinecap="round" />
            <path d="M74 62 L58 34" stroke="#B91C1C" strokeWidth="14" strokeLinecap="round" />
            <path d="M102 178 C64 166, 44 126, 52 84 C58 58, 86 48, 108 58 C134 48, 158 68, 152 104 C146 138, 126 168, 102 178 Z" fill="#DC2626" />
            <path d="M72 82 C66 106, 74 134, 96 154" stroke="#FCA5A5" strokeWidth="5" strokeLinecap="round" opacity="0.45" />
            <path d="M108 66 C104 94, 96 120, 82 146 M102 98 C118 108, 126 122, 128 138" stroke="#7F1D1D" strokeWidth="3.5" strokeLinecap="round" />
          </svg>
        </div>

        <div className="bg-[#FAF6EE] text-[#123832] rounded-[20px] p-4 shadow-lg w-44 shrink-0">
          <div className="text-xs font-semibold text-[#4A5D58]">Nhịp tim (HR)</div>
          <svg viewBox="0 0 140 42" className="w-full h-10 my-1" fill="none">
            <path d="M2 24 L26 24 L34 16 L42 32 L54 6 L66 36 L76 20 L86 24 L106 24 L114 14 L122 28 L138 24" stroke="#FECACA" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M2 24 L26 24 L34 16 L42 32 L54 6 L66 36 L76 20 L86 24 L106 24 L114 14 L122 28 L138 24" stroke="#DC2626" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="nc-ecg-line" />
          </svg>
          <div className="text-2xl font-extrabold tracking-tight text-[#123832] tabular-nums">
            {bpm} <span className="text-sm font-bold text-[#4A5D58]">bpm</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 mt-4">
        <div className="rounded-2xl bg-white/10 border border-white/15 p-3">
          <div className="text-xs text-[#D5EFE6]">Khoảng R-R</div>
          <div className="text-base font-bold text-white mt-0.5 tabular-nums">{rrInterval} ms</div>
        </div>
        <div className="rounded-2xl bg-white/10 border border-white/15 p-3">
          <div className="text-xs text-[#D5EFE6]">Tín hiệu đo</div>
          <div className="text-base font-bold text-white mt-0.5 tabular-nums">97/100</div>
        </div>
      </div>
      <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-xs font-bold text-[#A7DFCE] group-hover:text-white transition">
        <span>Xem lịch sử & xu hướng</span>
        <span className="px-2.5 py-1 rounded-full bg-white/10">+ Nhập chỉ số</span>
      </div>
    </div>
  );
}

// Tranh minh họa InSpace: Khi CHƯA bật mắt (isMorning = false) thì CỬA ĐÓNG KÍN; khi BẬT MẮT thì CỬA MỞ RA kèm cảnh buổi sáng
function InSpaceIllustration({ isMorning = false }) {
  return (
    <div
      className="relative w-full h-full overflow-hidden flex items-center justify-center transition-colors duration-700"
      style={{
        background: isMorning
          ? 'linear-gradient(180deg, #FDE8C4 0%, #F9D29D 48%, #9FD3C7 100%)'
          : '#123832'
      }}
    >
      {/* Đường cắt cong kem S-curve đồng bộ liền mạch */}
      <svg className="hidden lg:block absolute inset-y-0 -left-1 h-full w-36 z-10" viewBox="0 0 160 800" preserveAspectRatio="none">
        <path d="M0,0 L125,0 C25,230 145,480 20,800 L0,800 Z" fill="#FAF6EE" />
      </svg>

      <svg viewBox="0 0 720 680" className="w-full h-full object-cover" fill="none">
        {/* Mặt trăng (Đêm) ↔ Mặt trời bình minh (Sáng) */}
        <g
          style={{
            transform: isMorning ? 'translate(-80px, 28px)' : 'translate(0px, 0px)',
            transition: 'transform 700ms cubic-bezier(0.22, 1, 0.36, 1)'
          }}
        >
          <circle
            cx="585"
            cy="115"
            r={isMorning ? 62 : 44}
            fill={isMorning ? '#F59E0B' : '#FAF6EE'}
            opacity={isMorning ? '0.25' : '0.12'}
          />
          <circle
            cx="585"
            cy="115"
            r={isMorning ? 36 : 24}
            fill={isMorning ? '#F59E0B' : '#FAF6EE'}
          />
        </g>

        {/* Sao ban đêm hoặc mây buổi sáng */}
        {!isMorning ? (
          <>
            <circle cx="290" cy="120" r="3" fill="#FAF6EE" opacity="0.7" />
            <circle cx="430" cy="84" r="2.5" fill="#A7DFCE" opacity="0.8" />
            <circle cx="515" cy="172" r="3" fill="#FAF6EE" opacity="0.55" />
          </>
        ) : (
          <g opacity="0.85">
            <rect x="260" y="95" width="110" height="26" rx="13" fill="#FAF6EE" />
            <rect x="295" y="82" width="60" height="22" rx="11" fill="#FAF6EE" />
            <rect x="460" y="195" width="120" height="24" rx="12" fill="#FAF6EE" />
          </g>
        )}

        {/* Dãy núi chuyển sắc theo thời gian */}
        <polygon points="120,540 340,250 540,540" fill={isMorning ? '#5A9A8B' : '#1C4D44'} />
        <polygon points="320,540 560,200 740,540" fill={isMorning ? '#3C7A6C' : '#0E2C27'} />

        {/* Luồng sáng tỏa ra nền đất chỉ xuất hiện khi cửa MỞ */}
        <polygon
          points="266,525 399,525 465,680 185,680"
          fill="#FEF3C7"
          style={{
            opacity: isMorning ? 0.28 : 0,
            transition: 'opacity 600ms ease'
          }}
        />

        {/* Khung cửa */}
        <rect x="250" y="265" width="165" height="260" rx="8" fill={isMorning ? '#FCD34D' : '#24574E'} />
        {/* Bên trong khung cửa (sáng rực khi mở, tối khi đóng) */}
        <rect x="266" y="280" width="133" height="230" fill={isMorning ? '#FEF3C7' : '#0F2E28'} />

        {/* Cánh cửa ĐÓNG KÍN khi chưa bật mắt (isMorning = false) */}
        <g
          style={{
            opacity: isMorning ? 0 : 1,
            transition: 'opacity 450ms ease'
          }}
        >
          <rect x="266" y="280" width="133" height="230" rx="4" fill="#1E5F54" stroke="#3A8F7E" strokeWidth="2.5" />
          <rect x="284" y="302" width="97" height="82" rx="5" fill="#174D44" />
          <rect x="284" y="400" width="97" height="88" rx="5" fill="#174D44" />
          <circle cx="382" cy="396" r="7" fill="#A7DFCE" />
        </g>

        {/* Cánh cửa MỞ RA khi bật mắt (isMorning = true) */}
        <g
          style={{
            opacity: isMorning ? 1 : 0,
            transform: isMorning ? 'translateX(0px)' : 'translateX(-18px)',
            transition: 'all 550ms cubic-bezier(0.22, 1, 0.36, 1)'
          }}
        >
          <polygon points="415,265 498,232 498,558 415,525" fill="#267365" />
          <circle cx="480" cy="396" r="8" fill="#FAF6EE" />
        </g>

        {/* Tòa nhà phụ */}
        <rect x="498" y="355" width="200" height="170" rx="6" fill={isMorning ? '#1E5F54' : '#16463E'} />
        <rect x="526" y="400" width="40" height="50" rx="6" fill={isMorning ? '#FEF3C7' : '#24574E'} />
        <rect x="586" y="400" width="40" height="50" rx="6" fill={isMorning ? '#FEF3C7' : '#24574E'} />
        <rect x="220" y="525" width="215" height="16" rx="4" fill={isMorning ? '#D99B52' : '#3A8F7E'} />
        <rect x="200" y="541" width="235" height="16" rx="4" fill={isMorning ? '#B87A38' : '#1E5F54'} />
        <rect x="0" y="557" width="720" height="123" fill={isMorning ? '#1B4D45' : '#0B2420'} />
      </svg>
    </div>
  );
}

// ============================================================================
// 4. ỨNG DỤNG CHÍNH (ĐẦY ĐỦ 7 MÀN HÌNH ĐỒNG BỘ + ĐÃ XỬ LÝ P0, P1, P2)
// ============================================================================
export default function App() {
  useEffect(() => {
    const id = 'nutricare-be-vietnam-font';
    if (!document.getElementById(id)) {
      const link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      link.href =
        'https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,300;1,400;1,500&display=swap';
      document.head.appendChild(link);
    }
  }, []);

  // Ngày giờ thực (P2: không hardcode ngày giờ)
  const [nowDate] = useState(() => new Date());
  const todayLabel = `${nowDate.getDate()} Th${nowDate.getMonth() + 1}`;
  const currentHour = nowDate.getHours();
  const greetingText =
    currentHour < 12 ? 'Chào buổi sáng' : currentHour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
  const liveClockLabel = `${String(nowDate.getHours()).padStart(2, '0')}:${String(
    nowDate.getMinutes()
  ).padStart(2, '0')}`;

  // Điều hướng & Toast
  const [screen, setScreen] = useState('landing');
  const [devMenuOpen, setDevMenuOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const toastTimerRef = useRef(null);

  const showToast = (msg) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 3400);
  };

  const handleLogout = () => {
    setScreen('landing');
    setDevMenuOpen(false);
    showToast('Đã đăng xuất khỏi tài khoản');
  };

  // Trạng thái xác nhận hành động nguy hiểm (P1)
  const [confirmAction, setConfirmAction] = useState(null); // { title, message, confirmLabel, onConfirm }

  // Trang chủ
  const [landingDoctorIdx, setLandingDoctorIdx] = useState(0);

  // Đăng nhập / Quên mật khẩu + Icon con mắt chuyển cảnh Đêm ↔ Sáng
  const [authMode, setAuthMode] = useState('login'); // login | forgot
  const [selectedLoginRole, setSelectedLoginRole] = useState('patient');
  const [loginEmail, setLoginEmail] = useState('minhanh@nutricare.vn');
  const [loginPassword, setLoginPassword] = useState('12345678');
  const [newResetPassword, setNewResetPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Khai báo hồ sơ ban đầu (P1: không điền sẵn dữ liệu giả, có validate từng bước & màn hình xác nhận)
  const [intakeStep, setIntakeStep] = useState(1);
  const [intakeError, setIntakeError] = useState('');
  const [intakeSubmittedData, setIntakeSubmittedData] = useState(null);
  const [intakeForm, setIntakeForm] = useState({
    name: '',
    age: '',
    gender: 'Nam',
    heightCm: '',
    weightKg: '',
    conditions: [],
    allergies: '',
    goal: ''
  });

  // Dữ liệu dùng chung
  const [doctors, setDoctors] = useState(INITIAL_DOCTORS);
  const [recipes, setRecipes] = useState(INITIAL_RECIPES);
  const [patients, setPatients] = useState(INITIAL_PATIENTS);
  const [pendingIntakes, setPendingIntakes] = useState(INITIAL_INTAKES);
  const [proposedFoods, setProposedFoods] = useState(INITIAL_PROPOSED_FOODS);
  const [users, setUsers] = useState(INITIAL_USERS);
  const [auditLogs, setAuditLogs] = useState(INITIAL_AUDIT_LOGS);

  const addAuditLog = (actor, action, category) => {
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setAuditLogs((prev) => [{ id: `a-${Date.now()}`, time, actor, action, category }, ...prev]);
  };

  // Bệnh nhân (p1)
  const [patientTab, setPatientTab] = useState('meals');
  const [mealSearch, setMealSearch] = useState('');
  const [mealCategory, setMealCategory] = useState('Tất cả');
  const [dietFilter, setDietFilter] = useState('Tất cả');
  const [eatenIds, setEatenIds] = useState(['r1', 'r2']);
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [recipeServings, setRecipeServings] = useState(1);
  const [recipeModalTab, setRecipeModalTab] = useState('ingredients');
  const [activeGuideStep, setActiveGuideStep] = useState(0);
  const [stepTimerSec, setStepTimerSec] = useState(0);
  const [stepTimerRunning, setStepTimerRunning] = useState(false);
  const [checkedIngredients, setCheckedIngredients] = useState({});

  // Nước & Sinh hiệu của p1
  const [waterGoalMl, setWaterGoalMl] = useState(2000);
  const [waterLogs, setWaterLogs] = useState([
    { id: 'w1', time: '07:30', amount: 500, label: 'Sau khi thức dậy' },
    { id: 'w2', time: '10:45', amount: 250, label: 'Giữa buổi sáng' },
    { id: 'w3', time: '13:15', amount: 500, label: 'Sau bữa trưa' }
  ]);
  const totalWaterMl = waterLogs.reduce((sum, item) => sum + item.amount, 0);

  const [weightHistory, setWeightHistory] = useState([
    { date: todayLabel, value: 62.4, note: 'Sáng lúc đói' },
    { date: '23 Th11', value: 63.1, note: 'Tuần 3' },
    { date: '16 Th11', value: 63.8, note: 'Tuần 2' },
    { date: '09 Th11', value: 64.1, note: 'Bắt đầu lộ trình' }
  ]);
  const [bpHistory, setBpHistory] = useState([
    { date: `${todayLabel} 08:00`, sys: 118, dia: 76, note: 'Nghỉ ngơi 5 phút' },
    { date: '27 Th11 08:15', sys: 120, dia: 78, note: 'Buổi sáng' },
    { date: '24 Th11 20:00', sys: 124, dia: 80, note: 'Buổi tối' }
  ]);
  const [glucoseHistory, setGlucoseHistory] = useState([
    { date: `${todayLabel} 07:10`, value: 5.4, context: 'Lúc đói' },
    { date: '28 Th11 14:00', value: 6.6, context: 'Sau ăn 2h' },
    { date: '25 Th11 07:05', value: 5.6, context: 'Lúc đói' }
  ]);
  const [hrHistory, setHrHistory] = useState([
    { date: `${todayLabel} 08:05`, value: 72, note: 'Nghỉ ngơi' },
    { date: '28 Th11 18:30', value: 78, note: 'Sau đi bộ nhẹ' },
    { date: '25 Th11 08:00', value: 70, note: 'Nghỉ ngơi' }
  ]);

  // Modal sinh hiệu (P1: xóa giá trị điền sẵn & hiện lỗi rõ ràng)
  const [activeVitalModal, setActiveVitalModal] = useState(null);
  const [vitalError, setVitalError] = useState('');
  const [vitalInputWeight, setVitalInputWeight] = useState('');
  const [vitalInputSys, setVitalInputSys] = useState('');
  const [vitalInputDia, setVitalInputDia] = useState('');
  const [vitalInputGlucose, setVitalInputGlucose] = useState('');
  const [vitalInputGlucoseCtx, setVitalInputGlucoseCtx] = useState('Lúc đói');
  const [vitalInputHr, setVitalInputHr] = useState('');

  // Lịch hẹn & Tạm dừng
  const [appointments, setAppointments] = useState([
    {
      id: 'ap1',
      patientId: 'p1',
      patientName: 'Nguyễn Minh Anh',
      doctorName: 'BS. Trần Minh Khôi',
      date: '04/12/2026',
      slot: '09:30',
      type: 'Tái khám dinh dưỡng trực tuyến',
      status: 'Đã xác nhận'
    },
    {
      id: 'ap2',
      patientId: 'p2',
      patientName: 'Trần Hoàng Nam',
      doctorName: 'BS. Trần Minh Khôi',
      date: '05/12/2026',
      slot: '14:00',
      type: 'Đánh giá đường huyết tuần 4',
      status: 'Chờ xác nhận'
    }
  ]);
  const [newApptDate, setNewApptDate] = useState('2026-12-08');
  const [newApptSlot, setNewApptSlot] = useState('10:00');
  const [newApptNote, setNewApptNote] = useState('');
  const [pauseRequested, setPauseRequested] = useState(false);
  const [pauseReason, setPauseReason] = useState('');

  // Luồng Đặt lịch hẹn & Gọi tư vấn Video theo mẫu MediCare (video appointment.mp4)
  const [apptView, setApptView] = useState('discover'); // discover | detail | confirmed | list | call
  const [apptSpecialty, setApptSpecialty] = useState('Tất cả');
  const [apptSearch, setApptSearch] = useState('');
  const [selectedApptDoc, setSelectedApptDoc] = useState(INITIAL_DOCTORS[0]);
  const [selectedApptSlot, setSelectedApptSlot] = useState('09:30');
  const [selectedApptPlan, setSelectedApptPlan] = useState('weekly'); // weekly | once
  const [confirmedAppt, setConfirmedAppt] = useState(null);
  const [activeCallAppt, setActiveCallAppt] = useState(null);
  const [callSeconds, setCallSeconds] = useState(0);
  const [callMuted, setCallMuted] = useState(false);
  const [callCamOff, setCallCamOff] = useState(false);
  const [callChatOpen, setCallChatOpen] = useState(false);
  const [callChatDraft, setCallChatDraft] = useState('');
  const [callMessages, setCallMessages] = useState([
    { id: 'cm1', sender: 'doctor', time: liveClockLabel, text: 'Chào Minh Anh, bạn nhớ đo đường huyết trước bữa tối hôm nay chưa?' }
  ]);

  // Đếm thời gian khi đang gọi Video tư vấn
  useEffect(() => {
    if (apptView !== 'call') return;
    const t = setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [apptView]);

  // Chat (tách bản nháp theo từng bệnh nhân)
  const [chatDrafts, setChatDrafts] = useState({});

  // Bác sĩ
  const [doctorTab, setDoctorTab] = useState('overview');
  const [activePatientId, setActivePatientId] = useState('p1');
  const [showProposeModal, setShowProposeModal] = useState(false);
  const [proposeForm, setProposeForm] = useState({ name: '', mealSlot: 'Bữa trưa', kcal: 390, doctorTip: '' });

  // Trưởng khoa
  const [headTab, setHeadTab] = useState('overview');
  const [headChartRange, setHeadChartRange] = useState('day');
  const [headSearch, setHeadSearch] = useState('');
  const [assignDoctorChoice, setAssignDoctorChoice] = useState({});

  // Admin
  const [adminTab, setAdminTab] = useState('users');
  const [adminSearch, setAdminSearch] = useState('');
  const [adminRoleFilter, setAdminRoleFilter] = useState('Tất cả');
  const [newUserForm, setNewUserForm] = useState({ name: '', email: '', role: 'Bệnh nhân' });
  const [sysSettings, setSysSettings] = useState({
    waterGoal: 2000,
    glucoseThreshold: 7.8,
    bpSysThreshold: 140,
    maxCasesPerDoctor: 20,
    autoReminder: true
  });
  const [foodGroups, setFoodGroups] = useState([
    'Ngũ cốc nguyên hạt',
    'Cá & Hải sản giàu Omega-3',
    'Đạm thực vật & Đậu hạt',
    'Rau xanh ít tinh bột',
    'Trái cây chỉ số đường huyết thấp'
  ]);
  const [newFoodGroup, setNewFoodGroup] = useState('');

  // Đóng mọi modal bằng phím Escape (P0 Accessibility)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (confirmAction) setConfirmAction(null);
        else if (selectedRecipe) setSelectedRecipe(null);
        else if (activeVitalModal) setActiveVitalModal(null);
        else if (showProposeModal) setShowProposeModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmAction, selectedRecipe, activeVitalModal, showProposeModal]);

  // Đồng hồ đếm ngược cho từng bước nấu trong Modal Công thức (P1)
  useEffect(() => {
    if (!stepTimerRunning || stepTimerSec <= 0) {
      if (stepTimerRunning && stepTimerSec <= 0) {
        setStepTimerRunning(false);
        showToast('Hết giờ cho bước nấu hiện tại!');
      }
      return;
    }
    const timer = setInterval(() => setStepTimerSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [stepTimerRunning, stepTimerSec]);

  // Dữ liệu dẫn xuất
  const mainPatient = patients.find((p) => p.id === 'p1') || patients[0];
  const activePatient = patients.find((p) => p.id === activePatientId) || patients[0];
  const prescribedRecipes = recipes.filter((r) => mainPatient.prescriptionRecipeIds.includes(r.id));
  const totalPrescribedKcal = prescribedRecipes.reduce((s, r) => s + r.kcal, 0);
  const eatenKcal = prescribedRecipes.filter((r) => eatenIds.includes(r.id)).reduce((s, r) => s + r.kcal, 0);

  const latestWeight = weightHistory[0];
  const latestBmi = (latestWeight.value / Math.pow(mainPatient.heightCm / 100, 2)).toFixed(1);
  const latestBp = bpHistory[0];
  const latestGlucose = glucoseHistory[0];
  const latestHr = hrHistory[0];

  const bmiMeta = getBmiMeta(latestBmi);
  const bpMeta = getBpMeta(latestBp.sys, latestBp.dia, sysSettings.bpSysThreshold);
  const glucoseMeta = getGlucoseMeta(latestGlucose.value, latestGlucose.context, sysSettings.glucoseThreshold);

  const openRecipeModal = (meal) => {
    setSelectedRecipe(meal);
    setRecipeServings(1);
    setRecipeModalTab('ingredients');
    setActiveGuideStep(0);
    setStepTimerRunning(false);
    const firstMin = meal.steps?.[0]?.durationMin || 5;
    setStepTimerSec(firstMin * 60);
  };

  const openVitalModal = (type) => {
    setVitalError('');
    setVitalInputWeight('');
    setVitalInputSys('');
    setVitalInputDia('');
    setVitalInputGlucose('');
    setVitalInputHr('');
    setActiveVitalModal(type);
  };

  const handleToggleEaten = (recipeId) => {
    setEatenIds((prev) =>
      prev.includes(recipeId) ? prev.filter((id) => id !== recipeId) : [...prev, recipeId]
    );
    showToast('Đã cập nhật nhật ký bữa ăn hôm nay');
  };

  const handleAddWater = (amount) => {
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setWaterLogs((prev) => [{ id: `w-${Date.now()}`, time, amount, label: `+${amount} ml` }, ...prev]);
    setPatients((prev) =>
      prev.map((p) => (p.id === 'p1' ? { ...p, waterMl: p.waterMl + amount } : p))
    );
    showToast(`Đã ghi nhận thêm ${amount} ml nước`);
  };

  const handleRemoveLastWater = () => {
    if (waterLogs.length === 0) return;
    const removed = waterLogs[0].amount;
    setWaterLogs((prev) => prev.slice(1));
    setPatients((prev) =>
      prev.map((p) => (p.id === 'p1' ? { ...p, waterMl: Math.max(0, p.waterMl - removed) } : p))
    );
    showToast('Đã hoàn tác lần uống nước gần nhất');
  };

  const handleSendMessage = (targetPatientId, sender) => {
    const draftKey = `${sender}-${targetPatientId}`;
    const text = (chatDrafts[draftKey] || '').trim();
    if (!text) return;
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const newMsg = { id: `m-${Date.now()}`, sender, time, text };
    setPatients((prev) =>
      prev.map((p) => (p.id === targetPatientId ? { ...p, messages: [...p.messages, newMsg] } : p))
    );
    setChatDrafts((prev) => ({ ...prev, [draftKey]: '' }));
  };

  const handleSaveVital = (type) => {
    const now = new Date();
    const dateLabel = `${todayLabel} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setVitalError('');

    if (type === 'weight') {
      const val = parseFloat(vitalInputWeight);
      if (isNaN(val) || val < 25 || val > 200) {
        setVitalError('Vui lòng nhập cân nặng hợp lệ từ 25 đến 200 kg.');
        return;
      }
      setWeightHistory((prev) => [{ date: todayLabel, value: val, note: 'Vừa cập nhật' }, ...prev]);
      setPatients((prev) => prev.map((p) => (p.id === 'p1' ? { ...p, weightKg: val } : p)));
      showToast(`Đã lưu cân nặng ${val} kg`);
    } else if (type === 'bp') {
      const sys = parseInt(vitalInputSys, 10);
      const dia = parseInt(vitalInputDia, 10);
      if (isNaN(sys) || isNaN(dia) || sys < 70 || sys > 240 || dia < 40 || dia > 150 || sys <= dia) {
        setVitalError('Huyết áp không hợp lệ (Tâm thu 70–240, Tâm trương 40–150 và Tâm thu > Tâm trương).');
        return;
      }
      setBpHistory((prev) => [{ date: dateLabel, sys, dia, note: 'Vừa đo' }, ...prev]);
      setPatients((prev) => prev.map((p) => (p.id === 'p1' ? { ...p, bp: { sys, dia } } : p)));
      showToast(`Đã lưu huyết áp ${sys}/${dia} mmHg`);
    } else if (type === 'glucose') {
      const val = parseFloat(vitalInputGlucose);
      if (isNaN(val) || val < 2.0 || val > 30.0) {
        setVitalError('Vui lòng nhập đường huyết hợp lệ từ 2.0 đến 30.0 mmol/L.');
        return;
      }
      setGlucoseHistory((prev) => [{ date: dateLabel, value: val, context: vitalInputGlucoseCtx }, ...prev]);
      setPatients((prev) =>
        prev.map((p) => (p.id === 'p1' ? { ...p, glucose: { value: val, context: vitalInputGlucoseCtx } } : p))
      );
      showToast(`Đã lưu đường huyết ${val} mmol/L`);
    } else if (type === 'hr') {
      const val = parseInt(vitalInputHr, 10);
      if (isNaN(val) || val < 35 || val > 220) {
        setVitalError('Vui lòng nhập nhịp tim hợp lệ từ 35 đến 220 bpm.');
        return;
      }
      setHrHistory((prev) => [{ date: dateLabel, value: val, note: 'Vừa đo' }, ...prev]);
      setPatients((prev) => prev.map((p) => (p.id === 'p1' ? { ...p, hr: val } : p)));
      showToast(`Đã lưu nhịp tim ${val} bpm`);
    }
    setActiveVitalModal(null);
  };

  const handleValidateIntakeNext = () => {
    setIntakeError('');
    if (intakeStep === 1) {
      const age = Number(intakeForm.age);
      const h = Number(intakeForm.heightCm);
      const w = Number(intakeForm.weightKg);
      if (!intakeForm.name.trim()) return setIntakeError('Vui lòng nhập họ và tên.');
      if (!age || age < 10 || age > 110) return setIntakeError('Tuổi hợp lệ từ 10 đến 110.');
      if (!h || h < 100 || h > 230) return setIntakeError('Chiều cao hợp lệ từ 100 đến 230 cm.');
      if (!w || w < 25 || w > 200) return setIntakeError('Cân nặng hợp lệ từ 25 đến 200 kg.');
      setIntakeStep(2);
    } else if (intakeStep === 2) {
      setIntakeStep(3);
    }
  };

  const handleSubmitIntake = () => {
    setIntakeError('');
    if (!intakeForm.goal.trim()) {
      setIntakeError('Vui lòng mô tả ngắn mục tiêu dinh dưỡng của bạn.');
      return;
    }
    const h = Number(intakeForm.heightCm);
    const w = Number(intakeForm.weightKg);
    const bmi = Number((w / Math.pow(h / 100, 2)).toFixed(1));
    const newIntake = {
      id: `in-${Date.now()}`,
      name: intakeForm.name.trim(),
      age: Number(intakeForm.age),
      gender: intakeForm.gender,
      heightCm: h,
      weightKg: w,
      bmi,
      conditions: intakeForm.conditions.length ? intakeForm.conditions : ['Theo dõi dinh dưỡng'],
      allergies: intakeForm.allergies.trim() || 'Không có',
      goal: intakeForm.goal.trim(),
      submittedAt: `Hôm nay, ${liveClockLabel}`,
      status: 'Chờ tiếp nhận'
    };
    setPendingIntakes((prev) => [newIntake, ...prev]);
    addAuditLog(newIntake.name, 'Gửi hồ sơ khai báo sức khỏe ban đầu', 'Tiếp nhận');
    setIntakeSubmittedData(newIntake);
    showToast('Hồ sơ của bạn đã được gửi tới Trưởng khoa!');
  };

  const handleApproveIntake = (intake) => {
    const chosenDocId = assignDoctorChoice[intake.id] || 'd1';
    const doc = doctors.find((d) => d.id === chosenDocId) || doctors[0];
    setPendingIntakes((prev) => prev.filter((item) => item.id !== intake.id));
    setDoctors((prev) =>
      prev.map((d) => (d.id === doc.id ? { ...d, cases: d.cases + 1 } : d))
    );
    setPatients((prev) => [
      {
        id: `p-${Date.now()}`,
        name: intake.name,
        age: intake.age,
        gender: intake.gender,
        bloodType: 'O+',
        heightCm: intake.heightCm,
        diagnosis: intake.conditions.join(', '),
        doctorId: doc.id,
        compliance: 100,
        prescriptionStatus: 'Mới tiếp nhận',
        prescriptionRecipeIds: ['r1', 'r2', 'r3', 'r4'],
        doctorNote: 'Bắt đầu theo dõi dinh dưỡng tuần đầu tiên.',
        avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80',
        waterMl: 0,
        weightKg: intake.weightKg,
        bp: { sys: 120, dia: 78 },
        glucose: { value: 5.4, context: 'Lúc đói' },
        hr: 72,
        messages: [{ id: `m-${Date.now()}`, sender: 'doctor', time: liveClockLabel, text: `Chào ${intake.name}, tôi là BS. ${doc.name} sẽ đồng hành cùng bạn.` }]
      },
      ...prev
    ]);
    addAuditLog('PGS.TS. Nguyễn Hoàng Nam', `Tiếp nhận ${intake.name} & phân công BS. ${doc.name}`, 'Phân công');
    showToast(`Đã tiếp nhận ${intake.name} và phân công cho BS. ${doc.name}`);
  };

  const handleExportHeadReport = () => {
    const lines = [
      `BAO CAO HOAT DONG KHOA DINH DUONG - ${todayLabel} ${liveClockLabel}`,
      `Tong so benh nhan dang theo doi: ${patients.length}`,
      `Ho so cho tiep nhan: ${pendingIntakes.length}`,
      `Mon an cho phe duyet: ${proposedFoods.length}`,
      `---`,
      ...doctors.map((d) => `BS. ${d.name}: ${d.cases}/${sysSettings.maxCasesPerDoctor} ca`)
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bao-cao-khoa-dinh-duong.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã tải xuống báo cáo tổng hợp khoa!');
  };

  // ============================================================================
  // 5.1 TRANG CHỦ (LANDING PAGE KEM ẤM – LỤC BẢO, HERO CÓ CTA & SCRIM DỄ ĐỌC)
  // ============================================================================
  const renderLanding = () => {
    const currentDoc = doctors[landingDoctorIdx] || doctors[0];
    const services = [
      { num: '01', title: 'Thực đơn cá nhân hóa', desc: 'Bác sĩ kê từng bữa ăn theo thể trạng, bệnh lý và thói quen bếp nhà kèm bảng công thức dễ nấu.' },
      { num: '02', title: 'Theo dõi 4 chỉ số sinh hiệu', desc: 'Ghi nhận cân nặng, huyết áp, đường huyết và nhịp tim trực quan ngay trên thiết bị số.' },
      { num: '03', title: 'Nhật ký nước uống mỗi ngày', desc: 'Theo dõi lượng nước nạp vào theo từng ly và nhắc nhẹ nhàng để đạt mục tiêu mỗi ngày.' },
      { num: '04', title: 'Đồng hành 1-1 cùng bác sĩ', desc: 'Nhắn tin trực tiếp, đặt lịch tái khám linh hoạt và nhận điều chỉnh thực đơn kịp thời.' }
    ];

    return (
      <div className="min-h-screen bg-[#FAF6EE] text-[#123832] pb-24">
        {/* HERO TOÀN MÀN HÌNH — ẢNH RIÊNG BIỆT + SCRIM MỎNG ĐỂ CHỮ ĐẠT CONTRAST + CTA CHÍNH */}
        <section className="relative min-h-screen w-full flex flex-col justify-between overflow-hidden">
          <SmartImage
            src="https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=1800&q=85"
            alt="Bác sĩ dinh dưỡng tận tâm đồng hành cùng sức khỏe của bạn"
            className="absolute inset-0 w-full h-full object-cover object-[center_20%] nc-hero-zoom"
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(105deg, rgba(12,34,30,0.84) 0%, rgba(12,34,30,0.56) 44%, rgba(12,34,30,0.16) 100%)'
            }}
          />

          <header className="relative z-10 w-full max-w-7xl mx-auto px-6 sm:px-10 pt-7 flex flex-wrap items-center justify-between gap-4">
            <nav className="flex flex-wrap items-center gap-6 sm:gap-8 text-sm font-medium text-[#FAF6EE]">
              <a href="#services" className="hover:text-[#A7DFCE] transition">Dịch vụ</a>
              <a href="#sample-menu" className="hover:text-[#A7DFCE] transition">Thực đơn mẫu</a>
              <a href="#team" className="hover:text-[#A7DFCE] transition">Đội ngũ</a>
              <a href="#reviews" className="hover:text-[#A7DFCE] transition">Đánh giá</a>
            </nav>

            <div className="flex items-center gap-4 sm:gap-6">
              <button
                onClick={() => {
                  setAuthMode('login');
                  setScreen('login');
                }}
                className="text-sm font-semibold text-[#FAF6EE] hover:text-[#A7DFCE] transition cursor-pointer"
              >
                Đăng nhập
              </button>
              <button
                onClick={() => {
                  setIntakeSubmittedData(null);
                  setIntakeStep(1);
                  setScreen('intake');
                }}
                className="px-5 py-2.5 rounded-full bg-[#1E5F54] hover:bg-[#164A41] text-[#FAF6EE] text-sm font-bold shadow-md transition cursor-pointer"
              >
                Đăng ký
              </button>
            </div>
          </header>

          <div className="relative z-10 w-full max-w-7xl mx-auto px-6 sm:px-10 pb-20 sm:pb-24 pt-20">
            <h1 className="max-w-2xl text-4xl sm:text-6xl lg:text-[64px] font-light text-[#FAF6EE] tracking-[-0.02em] leading-[1.3]">
              <span className="block nc-fade-up">Sức Khỏe Của Bạn,</span>
              <span className="block nc-fade-up">Cam Kết Của Chúng Tôi</span>
              <span className="block italic font-normal mt-1 text-[#C8EFE2] nc-fade-up">
                về Dinh Dưỡng Chuẩn Mực
              </span>
            </h1>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                onClick={() => {
                  setIntakeSubmittedData(null);
                  setIntakeStep(1);
                  setScreen('intake');
                }}
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#1E5F54] hover:bg-[#164A41] text-[#FAF6EE] text-sm font-bold shadow-lg transition cursor-pointer"
              >
                <span>Bắt đầu lộ trình</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#sample-menu"
                className="px-6 py-3.5 rounded-full bg-[#FAF6EE]/95 hover:bg-white text-[#123832] text-sm font-bold transition"
              >
                Xem thực đơn mẫu
              </a>
            </div>
          </div>
        </section>

        {/* DỊCH VỤ */}
        <section id="services" className="max-w-7xl mx-auto px-6 sm:px-10 py-24">
          <ScrollReveal>
            <h2 className="text-3xl sm:text-5xl font-light text-[#123832] tracking-[-0.02em] leading-[1.2]">
              Chăm sóc dinh dưỡng <span className="italic text-[#1E5F54]">toàn diện mỗi ngày</span>
            </h2>
          </ScrollReveal>

          <div className="mt-14 divide-y divide-[#E2DAC7] border-t border-b border-[#E2DAC7]">
            {services.map((sv, idx) => (
              <ScrollReveal key={sv.num} delay={idx * 70}>
                <div className="py-8 grid grid-cols-1 md:grid-cols-12 gap-4 items-baseline group">
                  <div className="md:col-span-2 text-sm font-bold text-[#1E5F54]">{sv.num}</div>
                  <div className="md:col-span-5 text-xl sm:text-2xl font-semibold text-[#123832]">
                    {sv.title}
                  </div>
                  <div className="md:col-span-5 text-sm text-[#3F544F] leading-relaxed">{sv.desc}</div>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </section>

        {/* MỤC THỰC ĐƠN MẪU (P2: LINK ĐẾN SECTION THAY VÌ BẬT MODAL BẤT NGỜ) */}
        <section id="sample-menu" className="bg-[#F3EDE0] py-20">
          <div className="max-w-7xl mx-auto px-6 sm:px-10">
            <ScrollReveal>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <h2 className="text-3xl sm:text-4xl font-light text-[#123832]">
                  Thực đơn mẫu <span className="italic text-[#1E5F54]">chuẩn y khoa</span>
                </h2>
                <p className="text-sm text-[#4A5D58] max-w-md">
                  Mỗi món ăn đều được tính sẵn năng lượng, tỷ lệ đạm – tinh bột – chất béo và có hướng dẫn chế biến dễ làm.
                </p>
              </div>
            </ScrollReveal>

            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {recipes.slice(0, 4).map((meal) => (
                <button
                  key={meal.id}
                  onClick={() => openRecipeModal(meal)}
                  className="text-left bg-[#FAF6EE] rounded-2xl overflow-hidden border border-[#E2DAC7] hover:border-[#1E5F54] hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col"
                >
                  <div className="h-44 w-full bg-[#EAE2D0]">
                    <SmartImage src={meal.image} alt={meal.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[#1E5F54]">{meal.mealSlot} • {meal.timeMin} phút</div>
                      <div className="text-base font-bold text-[#123832] mt-1">{meal.name}</div>
                    </div>
                    <div className="text-sm font-semibold text-[#4A5D58]">
                      {meal.kcal} kcal • Đạm {meal.protein}g
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* ĐỘI NGŨ BÁC SĨ */}
        <section id="team" className="bg-[#FAF6EE] py-24">
          <div className="max-w-7xl mx-auto px-6 sm:px-10">
            <ScrollReveal>
              <div className="max-w-3xl md:ml-auto">
                <h2 className="text-3xl sm:text-5xl font-light text-[#123832] tracking-[-0.02em] leading-[1.24]">
                  Đội ngũ <span className="italic text-[#1E5F54]">bác sĩ tận tâm</span> luôn đồng hành
                  để mang đến cho bạn chế độ dinh dưỡng{' '}
                  <span className="italic text-[#1E5F54]">cá nhân hóa, chuẩn y khoa.</span>
                </h2>
              </div>
            </ScrollReveal>

            <div key={currentDoc.id} className="mt-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center nc-fade-up">
              <div className="lg:col-span-3 space-y-2">
                <div className="text-2xl italic font-light text-[#1E5F54]">BS.</div>
                <div className="text-3xl font-bold text-[#123832] leading-tight">{currentDoc.name}</div>
                <div className="text-sm text-[#4A5D58]">{currentDoc.title}</div>
              </div>

              <div className="lg:col-span-4">
                <div className="aspect-[4/4.3] rounded-3xl overflow-hidden bg-[#EAE2D0]">
                  <SmartImage src={currentDoc.avatar} alt={currentDoc.name} className="w-full h-full object-cover" />
                </div>
              </div>

              <div className="lg:col-span-5 flex flex-col justify-between h-full gap-8">
                <div className="space-y-5">
                  <p className="text-sm sm:text-base text-[#364A45] leading-relaxed">{currentDoc.bio}</p>
                  <div>
                    <div className="text-xs font-bold text-[#4A5D58] mb-2.5">Lĩnh vực chuyên môn</div>
                    <div className="flex flex-wrap gap-2">
                      {currentDoc.specialties.map((sp) => (
                        <span
                          key={sp}
                          className="px-3.5 py-1.5 rounded-full bg-[#E8F1EE] border border-[#C6DFD7] text-xs font-semibold text-[#1E5F54]"
                        >
                          {sp}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-6 border-t border-[#E2DAC7]">
                  <span className="text-sm font-bold text-[#4A5D58] tabular-nums">
                    {landingDoctorIdx + 1} / {doctors.length}
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      aria-label="Bác sĩ trước"
                      onClick={() => setLandingDoctorIdx((i) => (i - 1 + doctors.length) % doctors.length)}
                      className="w-11 h-11 rounded-full bg-[#FAF6EE] border border-[#C6D8D2] hover:border-[#1E5F54] text-[#123832] flex items-center justify-center transition cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <button
                      aria-label="Bác sĩ tiếp theo"
                      onClick={() => setLandingDoctorIdx((i) => (i + 1) % doctors.length)}
                      className="w-11 h-11 rounded-full bg-[#1E5F54] hover:bg-[#164A41] text-[#FAF6EE] flex items-center justify-center transition cursor-pointer"
                    >
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ĐÁNH GIÁ BỆNH NHÂN */}
        <section id="reviews" className="bg-[#EFE8D8] py-24">
          <div className="max-w-7xl mx-auto px-6 sm:px-10">
            <ScrollReveal>
              <div className="max-w-3xl md:mx-auto md:text-center">
                <h2 className="text-3xl sm:text-5xl font-light text-[#123832] tracking-[-0.02em] leading-[1.2]">
                  Đằng Sau Mỗi Thực Đơn
                  <span className="block italic text-[#1E5F54] mt-1">Là Một Hành Trình</span>
                </h2>
              </div>
            </ScrollReveal>

            <div className="mt-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {TESTIMONIALS.map((t, idx) => (
                <ScrollReveal key={t.id} delay={idx * 80}>
                  <div className="h-full bg-[#FAF6EE] rounded-2xl p-6 border border-[#E2DAC7] flex flex-col justify-between gap-6">
                    <p className="text-sm text-[#2A3F3A] leading-relaxed">"{t.quote}"</p>
                    <div className="flex items-center gap-3">
                      <SmartImage src={t.avatar} alt={t.name} className="w-10 h-10 rounded-full object-cover" />
                      <div>
                        <div className="text-sm font-bold text-[#123832]">{t.name}</div>
                        <div className="text-xs text-[#4A5D58]">{t.tag}</div>
                      </div>
                    </div>
                  </div>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* CTA CUỐI TRANG + HIỆU ỨNG TYPING */}
        <footer className="bg-[#123832] py-24 px-6 sm:px-10">
          <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-10">
            <div className="max-w-3xl">
              <TypingHeading textPrefix="Sẵn sàng bắt đầu lộ trình" textItalic="dinh dưỡng của riêng bạn?" />
            </div>

            <div className="flex flex-wrap items-center gap-4 shrink-0">
              <button
                onClick={() => {
                  setIntakeSubmittedData(null);
                  setIntakeStep(1);
                  setScreen('intake');
                }}
                className="px-8 py-4 rounded-full bg-[#1E5F54] hover:bg-[#267365] text-[#FAF6EE] text-sm font-bold transition cursor-pointer"
              >
                Đăng ký
              </button>
              <button
                onClick={() => {
                  setAuthMode('login');
                  setScreen('login');
                }}
                className="px-8 py-4 rounded-full bg-[#FAF6EE] hover:bg-white text-[#123832] text-sm font-bold transition cursor-pointer"
              >
                Đăng nhập
              </button>
            </div>
          </div>
        </footer>
      </div>
    );
  };

  // ============================================================================
  // 5.2 ĐĂNG NHẬP & QUÊN MẬT KHẨU (CON MẮT HIỆN MẬT KHẨU → CHUYỂN CẢNH BUỔI SÁNG)
  // ============================================================================
  const renderLogin = () => {
    const rolePresets = [
      { id: 'patient', label: 'Bệnh nhân', email: 'minhanh@nutricare.vn' },
      { id: 'doctor', label: 'Bác sĩ', email: 'khoi.bs@nutricare.vn' },
      { id: 'head', label: 'Trưởng khoa', email: 'truongkhoa@nutricare.vn' },
      { id: 'admin', label: 'Admin', email: 'admin@nutricare.vn' }
    ];

    const handleLoginSubmit = (e) => {
      e.preventDefault();
      if (authMode === 'forgot') {
        showToast(`Đã đặt lại mật khẩu cho ${loginEmail}. Vui lòng đăng nhập.`);
        setAuthMode('login');
        setShowPassword(false);
        return;
      }
      setScreen(selectedLoginRole);
      showToast('Đăng nhập thành công!');
    };

    return (
      <div className="min-h-screen bg-[#F3EDE0] p-4 sm:p-8 flex items-center justify-center pb-24">
        <div className="w-full max-w-5xl bg-[#FAF6EE] rounded-[30px] shadow-xl border border-[#E2DAC7] overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[620px]">
          <div className="lg:col-span-5 p-8 sm:p-11 flex flex-col justify-between bg-[#FAF6EE]">
            <div>
              <button
                onClick={() => setScreen('landing')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4A5D58] hover:text-[#1E5F54] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> Về trang chủ
              </button>
            </div>

            <form key={authMode} onSubmit={handleLoginSubmit} className="my-8 space-y-5 nc-fade-up">
              <div>
                <h2 className="text-3xl font-bold text-[#123832]">
                  {authMode === 'login' ? 'Đăng nhập' : 'Đặt lại mật khẩu'}
                </h2>
                <p className="text-sm text-[#4A5D58] mt-1.5">
                  {authMode === 'forgot'
                    ? 'Nhập email và mật khẩu mới. Bấm biểu tượng con mắt để kiểm tra mật khẩu.'
                    : 'Chọn vai trò hoặc nhập thông tin tài khoản của bạn.'}
                </p>
              </div>

              {authMode === 'login' && (
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#4A5D58] mb-2">
                    Vai trò đăng nhập
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {rolePresets.map((r) => (
                      <button
                        type="button"
                        key={r.id}
                        onClick={() => {
                          setSelectedLoginRole(r.id);
                          setLoginEmail(r.email);
                        }}
                        className={`py-2.5 px-3 rounded-xl text-sm font-semibold transition cursor-pointer ${
                          selectedLoginRole === r.id
                            ? 'bg-[#1E5F54] text-[#FAF6EE]'
                            : 'bg-[#F3EDE0] text-[#123832] hover:bg-[#E8E0CE]'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label htmlFor="auth-email" className="text-sm font-semibold text-[#2A3F3A]">
                    Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="w-full mt-1.5 px-4 py-3 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm font-medium text-[#123832] outline-none focus:border-[#1E5F54]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="auth-password" className="text-sm font-semibold text-[#2A3F3A]">
                      {authMode === 'forgot' ? 'Mật khẩu mới' : 'Mật khẩu'}
                    </label>
                    {authMode === 'login' && (
                      <button
                        type="button"
                        onClick={() => setAuthMode('forgot')}
                        className="text-xs font-bold text-[#1E5F54] hover:underline cursor-pointer"
                      >
                        Quên mật khẩu?
                      </button>
                    )}
                  </div>
                  <div className="relative mt-1.5">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder={authMode === 'forgot' ? 'Nhập mật khẩu mới (tối thiểu 6 ký tự)' : 'Nhập mật khẩu'}
                      value={authMode === 'forgot' ? newResetPassword : loginPassword}
                      onChange={(e) =>
                        authMode === 'forgot'
                          ? setNewResetPassword(e.target.value)
                          : setLoginPassword(e.target.value)
                      }
                      className="w-full pl-4 pr-12 py-3 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm font-medium text-[#123832] outline-none focus:border-[#1E5F54]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center text-[#364A45] hover:bg-[#E6DEC8] transition cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-full bg-[#1E5F54] hover:bg-[#164A41] text-[#FAF6EE] text-sm font-bold shadow-md transition cursor-pointer"
              >
                {authMode === 'login' ? 'Đăng nhập ngay' : 'Cập nhật mật khẩu mới'}
              </button>
            </form>

            <div className="text-sm text-[#4A5D58]">
              {authMode === 'login' ? (
                <>
                  Chưa có tài khoản?{' '}
                  <button
                    onClick={() => {
                      setIntakeSubmittedData(null);
                      setIntakeStep(1);
                      setScreen('intake');
                    }}
                    className="font-bold text-[#1E5F54] hover:underline cursor-pointer"
                  >
                    Đăng ký & khai báo hồ sơ
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setAuthMode('login')}
                  className="font-bold text-[#1E5F54] hover:underline cursor-pointer"
                >
                  ← Quay lại đăng nhập
                </button>
              )}
            </div>
          </div>

          {/* Cột minh họa chuyển mượt Đêm ↔ Buổi sáng khi bấm con mắt */}
          <div className="hidden lg:block lg:col-span-7">
            <InSpaceIllustration isMorning={showPassword} />
          </div>
        </div>
      </div>
    );
  };

  // ============================================================================
  // 5.3 ĐĂNG KÝ & KHAI BÁO SỨC KHỎE (VALIDATE TỪNG BƯỚC + MÀN HÌNH XÁC NHẬN)
  // ============================================================================
  const renderIntake = () => {
    const hVal = Number(intakeForm.heightCm);
    const wVal = Number(intakeForm.weightKg);
    const hasValidBmi = hVal >= 100 && wVal >= 25;
    const calcBmi = hasValidBmi ? (wVal / Math.pow(hVal / 100, 2)).toFixed(1) : null;
    const stepTitles = { 1: 'Thông tin & chỉ số cơ thể', 2: 'Tình trạng sức khỏe', 3: 'Mục tiêu dinh dưỡng' };
    const conditionOptions = [
      'Gan nhiễm mỡ',
      'Tiền đái tháo đường',
      'Tăng huyết áp',
      'Rối loạn mỡ máu',
      'Thừa cân nhẹ',
      'Dinh dưỡng cân bằng'
    ];

    if (intakeSubmittedData) {
      return (
        <div className="min-h-screen bg-[#F3EDE0] py-14 px-4 sm:px-8 flex items-center justify-center pb-28">
          <div className="max-w-xl w-full bg-[#FAF6EE] rounded-3xl p-8 border border-[#E2DAC7] text-center space-y-5 nc-fade-up">
            <div className="w-14 h-14 rounded-full bg-[#E6F4EE] text-[#1E5F54] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold text-[#123832]">Hồ sơ đã gửi — Chờ Trưởng khoa tiếp nhận</h1>
            <p className="text-sm text-[#4A5D58] leading-relaxed">
              Cảm ơn <b>{intakeSubmittedData.name}</b> (BMI {intakeSubmittedData.bmi}). Hồ sơ của bạn đã vào hàng chờ phê duyệt và sẽ được phân công bác sĩ chuyên khoa sớm nhất.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                onClick={() => {
                  setHeadTab('intake');
                  setScreen('head');
                }}
                className="px-6 py-3 rounded-full bg-[#1E5F54] text-[#FAF6EE] text-sm font-bold cursor-pointer"
              >
                Xem ở màn hình Trưởng khoa
              </button>
              <button
                onClick={() => setScreen('landing')}
                className="px-6 py-3 rounded-full bg-[#F3EDE0] border border-[#DDD3BD] text-[#123832] text-sm font-bold cursor-pointer"
              >
                Về trang chủ
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-[#F3EDE0] py-10 px-4 sm:px-8 pb-28">
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h1 className="text-2xl font-bold text-[#123832]">Đăng ký & Khai báo Sức khỏe</h1>
              <span className="text-sm font-bold text-[#1E5F54]">
                Bước {intakeStep}/3: {stepTitles[intakeStep]}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[#E2DAC7] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#1E5F54] transition-all duration-300"
                style={{ width: `${(intakeStep / 3) * 100}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div key={intakeStep} className="lg:col-span-8 bg-[#FAF6EE] rounded-3xl p-7 border border-[#E2DAC7] space-y-6 nc-fade-up">
              {intakeError && (
                <div role="alert" className="p-3.5 rounded-xl bg-[#FEE2E2] border border-[#FCA5A5] text-sm font-semibold text-[#991B1B]">
                  {intakeError}
                </div>
              )}

              {intakeStep === 1 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="in-name" className="text-sm font-semibold text-[#2A3F3A]">Họ và tên *</label>
                    <input
                      id="in-name"
                      placeholder="Ví dụ: Nguyễn Văn An"
                      value={intakeForm.name}
                      onChange={(e) => setIntakeForm({ ...intakeForm, name: e.target.value })}
                      className="w-full mt-1.5 px-4 py-3 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm outline-none focus:border-[#1E5F54]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="in-age" className="text-sm font-semibold text-[#2A3F3A]">Tuổi *</label>
                      <input
                        id="in-age"
                        type="number"
                        placeholder="34"
                        value={intakeForm.age}
                        onChange={(e) => setIntakeForm({ ...intakeForm, age: e.target.value })}
                        className="w-full mt-1.5 px-4 py-3 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm outline-none focus:border-[#1E5F54]"
                      />
                    </div>
                    <div>
                      <label htmlFor="in-gender" className="text-sm font-semibold text-[#2A3F3A]">Giới tính</label>
                      <select
                        id="in-gender"
                        value={intakeForm.gender}
                        onChange={(e) => setIntakeForm({ ...intakeForm, gender: e.target.value })}
                        className="w-full mt-1.5 px-3 py-3 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm outline-none"
                      >
                        <option value="Nam">Nam</option>
                        <option value="Nữ">Nữ</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="in-height" className="text-sm font-semibold text-[#2A3F3A]">Chiều cao (cm) *</label>
                    <input
                      id="in-height"
                      type="number"
                      placeholder="170"
                      value={intakeForm.heightCm}
                      onChange={(e) => setIntakeForm({ ...intakeForm, heightCm: e.target.value })}
                      className="w-full mt-1.5 px-4 py-3 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm font-semibold outline-none focus:border-[#1E5F54]"
                    />
                  </div>
                  <div>
                    <label htmlFor="in-weight" className="text-sm font-semibold text-[#2A3F3A]">Cân nặng (kg) *</label>
                    <input
                      id="in-weight"
                      type="number"
                      placeholder="65"
                      value={intakeForm.weightKg}
                      onChange={(e) => setIntakeForm({ ...intakeForm, weightKg: e.target.value })}
                      className="w-full mt-1.5 px-4 py-3 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm font-semibold outline-none focus:border-[#1E5F54]"
                    />
                  </div>
                </div>
              )}

              {intakeStep === 2 && (
                <div className="space-y-5">
                  <div>
                    <div className="text-sm font-semibold text-[#2A3F3A] mb-2.5">Chọn tình trạng sức khỏe (nếu có)</div>
                    <div className="flex flex-wrap gap-2.5">
                      {conditionOptions.map((cond) => {
                        const active = intakeForm.conditions.includes(cond);
                        return (
                          <button
                            key={cond}
                            type="button"
                            onClick={() =>
                              setIntakeForm((prev) => ({
                                ...prev,
                                conditions: active ? prev.conditions.filter((c) => c !== cond) : [...prev.conditions, cond]
                              }))
                            }
                            className={`px-4 py-2.5 rounded-full text-sm font-semibold transition cursor-pointer ${
                              active ? 'bg-[#1E5F54] text-[#FAF6EE]' : 'bg-[#F3EDE0] text-[#123832] hover:bg-[#E6DEC8]'
                            }`}
                          >
                            {active ? '✓ ' : ''}{cond}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <label htmlFor="in-allergies" className="text-sm font-semibold text-[#2A3F3A]">Thực phẩm dị ứng / kiêng kỵ</label>
                    <input
                      id="in-allergies"
                      placeholder="Ví dụ: Hải sản, đậu phộng hoặc để trống nếu không có"
                      value={intakeForm.allergies}
                      onChange={(e) => setIntakeForm({ ...intakeForm, allergies: e.target.value })}
                      className="w-full mt-1.5 px-4 py-3 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm outline-none focus:border-[#1E5F54]"
                    />
                  </div>
                </div>
              )}

              {intakeStep === 3 && (
                <div>
                  <label htmlFor="in-goal" className="text-sm font-semibold text-[#2A3F3A]">Mục tiêu dinh dưỡng mong muốn *</label>
                  <textarea
                    id="in-goal"
                    rows={4}
                    placeholder="Ví dụ: Giảm 5 kg trong 3 tháng, dễ nấu tại nhà..."
                    value={intakeForm.goal}
                    onChange={(e) => setIntakeForm({ ...intakeForm, goal: e.target.value })}
                    className="w-full mt-1.5 px-4 py-3 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm outline-none focus:border-[#1E5F54]"
                  />
                </div>
              )}

              <div className="flex items-center justify-between pt-4 border-t border-[#E2DAC7]">
                <button
                  onClick={() => {
                    setIntakeError('');
                    intakeStep > 1 ? setIntakeStep(intakeStep - 1) : setScreen('landing');
                  }}
                  className="px-5 py-2.5 rounded-full bg-[#F3EDE0] text-[#123832] text-sm font-semibold cursor-pointer"
                >
                  ← Quay lại
                </button>
                {intakeStep < 3 ? (
                  <button
                    onClick={handleValidateIntakeNext}
                    className="px-6 py-3 rounded-full bg-[#1E5F54] text-[#FAF6EE] text-sm font-bold cursor-pointer"
                  >
                    Tiếp tục →
                  </button>
                ) : (
                  <button
                    onClick={handleSubmitIntake}
                    className="px-7 py-3 rounded-full bg-[#123832] hover:bg-[#1E5F54] text-[#FAF6EE] text-sm font-bold transition cursor-pointer"
                  >
                    Hoàn tất & Gửi Trưởng khoa
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-4">
              <div className="bg-[#123832] rounded-3xl p-7 text-[#FAF6EE]">
                <div className="text-xs font-bold uppercase tracking-wider text-[#A7DFCE]">Chỉ số BMI tự tính</div>
                <div className="text-5xl font-extrabold mt-2 tabular-nums">{calcBmi || '--'}</div>
                <p className="mt-3 text-sm text-[#D5EFE6] leading-relaxed">
                  {!calcBmi
                    ? 'Nhập chiều cao và cân nặng để hệ thống tự tính chỉ số BMI.'
                    : Number(calcBmi) >= 25
                    ? 'Chỉ số đang ở ngưỡng thừa cân — bác sĩ sẽ thiết kế lộ trình giảm mỡ lành mạnh.'
                    : Number(calcBmi) < 18.5
                    ? 'Chỉ số hơi gầy — cần tăng đạm sạch và năng lượng đều đặn.'
                    : 'Chỉ số trong ngưỡng cân đối — tập trung duy trì dinh dưỡng tối ưu.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // ============================================================================
  // 5.4 GIAO DIỆN BỆNH NHÂN (DOCK ICON GIỮA, CHỮ ≥ 14PX, MÀU TRẠNG THÁI TRUNG THỰC)
  // ============================================================================
  const renderPatientApp = () => {
    const filteredPrescribed = prescribedRecipes.filter((m) => {
      const matchSearch = m.name.toLowerCase().includes(mealSearch.toLowerCase());
      const matchSlot = mealCategory === 'Tất cả' || m.mealSlot === mealCategory;
      const matchDiet = dietFilter === 'Tất cả' || (m.diets && m.diets.includes(dietFilter));
      return matchSearch && matchSlot && matchDiet;
    });

    const filteredLibrary = recipes.filter((m) => {
      const matchSearch = m.name.toLowerCase().includes(mealSearch.toLowerCase());
      const matchSlot = mealCategory === 'Tất cả' || m.mealSlot === mealCategory;
      return matchSearch && matchSlot;
    });

    const completionPct = Math.round(
      (eatenIds.filter((id) => mainPatient.prescriptionRecipeIds.includes(id)).length /
        Math.max(1, prescribedRecipes.length)) *
        100
    );

    const assignedDoctor = doctors.find((d) => d.id === mainPatient.doctorId) || doctors[0];
    const patientAppointments = appointments.filter((a) => a.patientId === mainPatient.id);
    const patientNavItems = [
      { id: 'meals', label: 'Thực đơn', shortLabel: 'Thực đơn', icon: Utensils },
      { id: 'vitals', label: 'Sinh hiệu', shortLabel: 'Sinh hiệu', icon: Heart },
      { id: 'library', label: 'Kho món', shortLabel: 'Kho món', icon: BookOpen },
      { id: 'appointments', label: 'Lịch hẹn', shortLabel: 'Lịch hẹn', icon: Calendar },
      { id: 'chat', label: 'Tin nhắn', shortLabel: 'Chat', icon: MessageCircle },
      { id: 'profile', label: 'Hồ sơ', shortLabel: 'Hồ sơ', icon: User }
    ];

    return (
      <div className="min-h-screen bg-[#F3EDE0] pb-28">
        {/* Thanh dock icon tròn đặt chính giữa (Desktop) + nút Đăng xuất */}
        <header className="hidden md:block sticky top-0 z-30 bg-[#F3EDE0]/95 backdrop-blur-md px-6 py-4">
          <div className="max-w-7xl mx-auto relative flex items-center justify-center">
            <nav
              aria-label="Điều hướng Bệnh nhân"
              className="inline-flex items-center gap-2 p-2 rounded-full bg-[#123832] shadow-lg"
            >
              {patientNavItems.map((t) => {
                const Icon = t.icon;
                const active = patientTab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setPatientTab(t.id)}
                    title={t.label}
                    aria-label={t.label}
                    className={`w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                      active
                        ? 'bg-[#FAF6EE] text-[#123832] shadow-md scale-105'
                        : 'text-[#D5EFE6] hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </button>
                );
              })}
            </nav>

            <button
              onClick={handleLogout}
              className="absolute right-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FAF6EE] border border-[#DDD3BD] hover:border-[#1E5F54] text-xs font-bold text-[#123832] transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </header>

        {/* Thanh Bottom Tab Bar chuẩn di động có nhãn chữ rõ ràng */}
        <nav
          aria-label="Điều hướng di động"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#123832] border-t border-white/10 px-1.5 py-1.5 grid grid-cols-6 gap-1"
        >
          {patientNavItems.map((t) => {
            const Icon = t.icon;
            const active = patientTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setPatientTab(t.id)}
                className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-xl transition ${
                  active ? 'bg-[#FAF6EE] text-[#123832]' : 'text-[#D5EFE6]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="text-[10px] font-bold leading-tight mt-0.5 truncate max-w-full">
                  {t.shortLabel}
                </span>
              </button>
            );
          })}
        </nav>

        <main key={patientTab} className="max-w-7xl mx-auto px-4 sm:px-8 py-6 nc-fade-up">
          {/* TAB 1: THỰC ĐƠN HÔM NAY */}
          {patientTab === 'meals' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <aside className="lg:col-span-3 space-y-5">
                <div className="bg-[#FAF6EE] rounded-2xl p-5 border border-[#E2DAC7] space-y-5">
                  <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD]">
                    <Search className="w-4 h-4 text-[#4A5D58]" />
                    <input
                      aria-label="Tìm món ăn hôm nay"
                      value={mealSearch}
                      onChange={(e) => setMealSearch(e.target.value)}
                      placeholder="Tìm món ăn..."
                      className="w-full bg-transparent text-sm text-[#123832] outline-none"
                    />
                  </div>

                  <div>
                    <div className="text-sm font-bold text-[#123832] mb-2">Bữa ăn trong ngày</div>
                    <div className="space-y-1">
                      {['Tất cả', 'Bữa sáng', 'Bữa trưa', 'Bữa tối', 'Bữa phụ'].map((slot) => (
                        <button
                          key={slot}
                          onClick={() => setMealCategory(slot)}
                          className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                            mealCategory === slot ? 'bg-[#1E5F54] text-[#FAF6EE]' : 'text-[#364A45] hover:bg-[#F3EDE0]'
                          }`}
                        >
                          {slot}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-sm font-bold text-[#123832] mb-2">Chế độ dinh dưỡng</div>
                    <div className="flex flex-wrap gap-2">
                      {['Tất cả', 'Ít muối', 'Giàu đạm', 'Ít tinh bột', 'Thanh đạm'].map((d) => (
                        <button
                          key={d}
                          onClick={() => setDietFilter(d)}
                          className={`px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                            dietFilter === d ? 'bg-[#123832] text-[#FAF6EE]' : 'bg-[#F3EDE0] text-[#1E5F54]'
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Thẻ nhắc nước nhanh */}
                <div className="bg-[#FAF6EE] rounded-2xl p-5 border border-[#E2DAC7] space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-bold text-[#123832]">Uống nước</span>
                    <span className="font-bold text-[#1E5F54]">{totalWaterMl} / {waterGoalMl} ml</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#E6DEC8] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#1E5F54] transition-all"
                      style={{ width: `${Math.min(100, (totalWaterMl / waterGoalMl) * 100)}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleAddWater(250)}
                      className="py-2.5 rounded-xl bg-[#F3EDE0] hover:bg-[#1E5F54] hover:text-white text-[#123832] text-sm font-bold transition cursor-pointer"
                    >
                      +250 ml
                    </button>
                    <button
                      onClick={() => handleAddWater(500)}
                      className="py-2.5 rounded-xl bg-[#1E5F54] text-[#FAF6EE] text-sm font-bold transition cursor-pointer"
                    >
                      +500 ml
                    </button>
                  </div>
                </div>
              </aside>

              <div className="lg:col-span-9 space-y-5">
                <div className="bg-[#123832] rounded-3xl p-6 text-[#FAF6EE] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-bold text-[#A7DFCE] uppercase tracking-wider">
                      Thực đơn bác sĩ kê • {todayLabel}
                    </div>
                    <h1 className="text-2xl font-extrabold mt-1">
                      Đã nạp {eatenKcal} / {totalPrescribedKcal} kcal ({completionPct}%)
                    </h1>
                    <p className="text-sm text-[#D5EFE6] mt-1.5 max-w-xl">{mainPatient.doctorNote}</p>
                  </div>
                  <button
                    onClick={() => setPatientTab('vitals')}
                    className="px-5 py-3 rounded-xl bg-[#FAF6EE] text-[#123832] text-sm font-bold shrink-0 cursor-pointer"
                  >
                    Cập nhật sinh hiệu →
                  </button>
                </div>

                {filteredPrescribed.length === 0 ? (
                  <div className="bg-[#FAF6EE] rounded-2xl p-12 text-center border border-[#E2DAC7] text-sm text-[#4A5D58]">
                    Không tìm thấy món phù hợp với bộ lọc hiện tại.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {filteredPrescribed.map((meal) => {
                      const done = eatenIds.includes(meal.id);
                      return (
                        <article
                          key={meal.id}
                          className="bg-[#FAF6EE] rounded-2xl overflow-hidden border border-[#E2DAC7] hover:border-[#1E5F54] transition-all flex flex-col justify-between"
                        >
                          <button
                            type="button"
                            onClick={() => openRecipeModal(meal)}
                            className="relative h-48 w-full bg-[#EAE2D0] cursor-pointer overflow-hidden text-left"
                          >
                            <SmartImage src={meal.image} alt={meal.name} className="w-full h-full object-cover" />
                            <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#FAF6EE] text-xs font-bold text-[#123832]">
                              {meal.mealSlot}
                            </span>
                            {done && (
                              <span className="absolute top-3 right-3 px-3 py-1 rounded-full bg-[#1E5F54] text-white text-xs font-bold">
                                ✓ Đã ăn
                              </span>
                            )}
                          </button>

                          <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                            <div>
                              <h2 className="text-base font-bold text-[#123832]">{meal.name}</h2>
                              <p className="text-sm text-[#4A5D58] mt-1 line-clamp-2">{meal.shortDesc}</p>
                              <div className="flex flex-wrap items-center gap-2 mt-3 text-xs font-bold">
                                <span className="px-2.5 py-1 rounded-lg bg-[#E8F1EE] text-[#1E5F54]">{meal.kcal} kcal</span>
                                <span className="px-2.5 py-1 rounded-lg bg-[#F3EDE0] text-[#364A45]">{meal.timeMin} phút</span>
                                <span className="px-2.5 py-1 rounded-lg bg-[#F3EDE0] text-[#364A45]">Đạm {meal.protein}g</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 pt-3 border-t border-[#E6DEC8]">
                              <button
                                onClick={() => openRecipeModal(meal)}
                                className="flex-1 py-2.5 rounded-xl bg-[#F3EDE0] hover:bg-[#E6DEC8] text-[#123832] text-sm font-bold transition cursor-pointer"
                              >
                                Xem công thức
                              </button>
                              <button
                                onClick={() => handleToggleEaten(meal.id)}
                                className={`px-4 py-2.5 rounded-xl text-sm font-bold transition cursor-pointer ${
                                  done ? 'bg-[#E6F4EE] text-[#14533C]' : 'bg-[#1E5F54] text-[#FAF6EE]'
                                }`}
                              >
                                {done ? 'Bỏ đánh dấu' : 'Đánh dấu đã ăn'}
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: NƯỚC & 4 THIẾT BỊ SINH HIỆU SVG */}
          {patientTab === 'vitals' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4 bg-[#FAF6EE] rounded-3xl p-6 border border-[#E2DAC7] flex flex-col items-center justify-between gap-5">
                <div className="w-full flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-[#123832]">Ly nước hôm nay</h2>
                    <p className="text-xs text-[#4A5D58]">Mục tiêu {waterGoalMl} ml</p>
                  </div>
                  <button
                    onClick={handleRemoveLastWater}
                    disabled={waterLogs.length === 0}
                    className="text-xs font-bold text-[#1E5F54] hover:underline disabled:opacity-40 cursor-pointer"
                  >
                    Hoàn tác lần uống gần nhất
                  </button>
                </div>

                <InteractiveWaterGlass currentMl={totalWaterMl} goalMl={waterGoalMl} />

                <div className="text-center">
                  <div className="text-2xl font-extrabold text-[#123832] tabular-nums">
                    {totalWaterMl.toLocaleString()} / {waterGoalMl.toLocaleString()} ml
                  </div>
                  <div className="text-sm text-[#4A5D58] mt-1">
                    {totalWaterMl >= waterGoalMl
                      ? 'Bạn đã hoàn thành mục tiêu nước hôm nay.'
                      : `Còn thiếu ${(waterGoalMl - totalWaterMl).toLocaleString()} ml nước`}
                  </div>
                </div>

                <div className="w-full grid grid-cols-2 gap-3">
                  <button
                    onClick={() => handleAddWater(250)}
                    className="py-3 rounded-xl bg-[#F3EDE0] hover:bg-[#1E5F54] hover:text-white text-[#123832] text-sm font-bold transition cursor-pointer"
                  >
                    +250 ml (1 ly)
                  </button>
                  <button
                    onClick={() => handleAddWater(500)}
                    className="py-3 rounded-xl bg-[#1E5F54] hover:bg-[#164A41] text-[#FAF6EE] text-sm font-bold transition cursor-pointer"
                  >
                    +500 ml (1 chai)
                  </button>
                </div>
              </div>

              <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-5">
                <button
                  type="button"
                  onClick={() => openVitalModal('weight')}
                  className="w-full text-left rounded-[24px] focus:outline-none focus:ring-2 focus:ring-[#1E5F54] cursor-pointer"
                >
                  <DarkWeightCard
                    weightKg={latestWeight.value}
                    bmi={latestBmi}
                    deltaKg={Number((latestWeight.value - (weightHistory[1]?.value || latestWeight.value)).toFixed(1))}
                    targetKg={58.0}
                    bmiMeta={bmiMeta}
                    history={weightHistory.map((x) => x.value)}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => openVitalModal('bp')}
                  className="w-full text-left rounded-[24px] focus:outline-none focus:ring-2 focus:ring-[#1E5F54] cursor-pointer"
                >
                  <DarkBloodPressureCard
                    sys={latestBp.sys}
                    dia={latestBp.dia}
                    bpMeta={bpMeta}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => openVitalModal('glucose')}
                  className="w-full text-left rounded-[24px] focus:outline-none focus:ring-2 focus:ring-[#1E5F54] cursor-pointer"
                >
                  <DarkGlucoseCard
                    value={latestGlucose.value}
                    context={latestGlucose.context}
                    glucoseMeta={glucoseMeta}
                    threshold={sysSettings.glucoseThreshold}
                    history={glucoseHistory.map((x) => x.value)}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => openVitalModal('hr')}
                  className="w-full text-left rounded-[24px] focus:outline-none focus:ring-2 focus:ring-[#1E5F54] cursor-pointer"
                >
                  <DarkAnatomicalHeartCard bpm={latestHr.value} compact />
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: KHO MÓN ĂN */}
          {patientTab === 'library' && (
            <div className="space-y-5">
              <div className="bg-[#FAF6EE] rounded-2xl p-5 border border-[#E2DAC7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-[#123832]">Kho món ăn chuẩn dinh dưỡng ({recipes.length} món)</h2>
                  <p className="text-sm text-[#4A5D58]">Bấm vào bất kỳ món nào để xem nguyên liệu và đồng hồ hướng dẫn nấu</p>
                </div>
                <input
                  aria-label="Tìm kiếm trong kho món"
                  value={mealSearch}
                  onChange={(e) => setMealSearch(e.target.value)}
                  placeholder="Tìm kiếm món ăn..."
                  className="px-4 py-2.5 rounded-full bg-[#F3EDE0] border border-[#DDD3BD] text-sm outline-none sm:w-64"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredLibrary.map((meal) => (
                  <button
                    key={meal.id}
                    type="button"
                    onClick={() => openRecipeModal(meal)}
                    className="text-left bg-[#FAF6EE] rounded-2xl overflow-hidden border border-[#E2DAC7] hover:border-[#1E5F54] transition cursor-pointer"
                  >
                    <div className="h-44 bg-[#EAE2D0]">
                      <SmartImage src={meal.image} alt={meal.name} className="w-full h-full object-cover" />
                    </div>
                    <div className="p-5 space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-bold text-[#1E5F54]">
                        <span>{meal.mealSlot}</span>
                        <span>{meal.difficulty}</span>
                      </div>
                      <div className="text-base font-bold text-[#123832]">{meal.name}</div>
                      <div className="text-sm text-[#4A5D58]">{meal.kcal} kcal • {meal.timeMin} phút • Đạm {meal.protein}g</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: LỊCH HẸN & ĐẶT TƯ VẤN (THEO VIDEO MẪU MEDICARE) */}
          {patientTab === 'appointments' && (() => {
            const specialtyTabs = [
              { id: 'Tất cả', label: 'Tất cả' },
              { id: 'Giảm cân lành mạnh', label: 'Giảm cân' },
              { id: 'Kiểm soát đường huyết', label: 'Đường huyết' },
              { id: 'Tim mạch & Huyết áp', label: 'Tim mạch' },
              { id: 'Dinh dưỡng lâm sàng', label: 'Lâm sàng' }
            ];
            const filteredApptDoctors = doctors.filter((d) => {
              const matchSpec = apptSpecialty === 'Tất cả' || d.specialties.includes(apptSpecialty);
              const matchQuery =
                d.name.toLowerCase().includes(apptSearch.toLowerCase()) ||
                d.title.toLowerCase().includes(apptSearch.toLowerCase()) ||
                d.specialties.join(' ').toLowerCase().includes(apptSearch.toLowerCase());
              return matchSpec && matchQuery;
            });
            const timeSlots = [
              { time: '08:30', available: true },
              { time: '09:30', available: true },
              { time: '10:30', available: false },
              { time: '14:00', available: true },
              { time: '15:30', available: true },
              { time: '17:00', available: false }
            ];

            const handleBookConsultation = () => {
              const formattedDate = newApptDate.split('-').reverse().join('/');
              const created = {
                id: `ap-${Date.now()}`,
                patientId: mainPatient.id,
                patientName: mainPatient.name,
                doctorId: selectedApptDoc.id,
                doctorName: `BS. ${selectedApptDoc.name}`,
                doctorAvatar: selectedApptDoc.avatar,
                date: formattedDate,
                slot: selectedApptSlot,
                type:
                  newApptNote.trim() ||
                  (selectedApptPlan === 'weekly'
                    ? 'Gói theo dõi dinh dưỡng hàng tuần (Tiết kiệm 10%)'
                    : 'Tư vấn dinh dưỡng 1 buổi trực tuyến'),
                location: selectedApptDoc.hospital,
                status: 'Đã xác nhận'
              };
              setAppointments((prev) => [created, ...prev]);
              setConfirmedAppt(created);
              setNewApptNote('');
              setApptView('confirmed');
              showToast(`Đã xác nhận lịch hẹn với BS. ${selectedApptDoc.name}!`);
            };

            const startVideoCall = (ap) => {
              setActiveCallAppt(ap);
              setCallSeconds(0);
              setCallMuted(false);
              setCallCamOff(false);
              setCallChatOpen(false);
              setApptView('call');
            };

            return (
              <div className="space-y-6">
                {/* Thanh chuyển nhanh giữa Đặt lịch mới và Tất cả lịch hẹn */}
                {apptView !== 'call' && (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex p-1.5 rounded-full bg-[#FAF6EE] border border-[#E2DAC7]">
                      <button
                        onClick={() => setApptView('discover')}
                        className={`px-5 py-2 rounded-full text-sm font-bold transition cursor-pointer ${
                          apptView === 'discover' || apptView === 'detail' || apptView === 'confirmed'
                            ? 'bg-[#123832] text-[#FAF6EE]'
                            : 'text-[#4A5D58] hover:text-[#123832]'
                        }`}
                      >
                        Đặt lịch chuyên gia
                      </button>
                      <button
                        onClick={() => setApptView('list')}
                        className={`px-5 py-2 rounded-full text-sm font-bold transition cursor-pointer ${
                          apptView === 'list'
                            ? 'bg-[#123832] text-[#FAF6EE]'
                            : 'text-[#4A5D58] hover:text-[#123832]'
                        }`}
                      >
                        Lịch hẹn của tôi ({patientAppointments.length})
                      </button>
                    </div>
                  </div>
                )}

                {/* BƯỚC 1: KHÁM PHÁ CHUYÊN KHOA & BÁC SĨ NỔI BẬT */}
                {apptView === 'discover' && (
                  <div className="space-y-6 nc-fade-up">
                    {/* Banner tìm kiếm & thẻ ngày giống video */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                      <div className="lg:col-span-8 bg-[#FAF6EE] rounded-3xl p-6 border border-[#E2DAC7] flex flex-col justify-between gap-5">
                        <div>
                          <div className="text-xs font-bold uppercase tracking-wider text-[#1E5F54]">
                            Đặt lịch tư vấn dinh dưỡng
                          </div>
                          <h2 className="text-2xl font-extrabold text-[#123832] mt-1">
                            Chọn chuyên gia đồng hành cùng bạn
                          </h2>
                        </div>

                        <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#F3EDE0] border border-[#DDD3BD]">
                          <Search className="w-5 h-5 text-[#4A5D58] shrink-0" />
                          <input
                            aria-label="Tìm bác sĩ hoặc chuyên khoa"
                            value={apptSearch}
                            onChange={(e) => setApptSearch(e.target.value)}
                            placeholder="Tìm tên bác sĩ, đường huyết, giảm cân, tim mạch..."
                            className="w-full bg-transparent text-sm text-[#123832] outline-none"
                          />
                        </div>

                        {/* Dải chuyên khoa tròn */}
                        <div className="flex flex-wrap items-center gap-2.5">
                          {specialtyTabs.map((sp) => {
                            const active = apptSpecialty === sp.id;
                            return (
                              <button
                                key={sp.id}
                                onClick={() => setApptSpecialty(sp.id)}
                                className={`px-4 py-2 rounded-full text-sm font-bold transition cursor-pointer ${
                                  active
                                    ? 'bg-[#1E5F54] text-[#FAF6EE] shadow-sm'
                                    : 'bg-[#F3EDE0] text-[#364A45] hover:bg-[#E6DEC8]'
                                }`}
                              >
                                {sp.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Thẻ lịch nhanh hôm nay */}
                      <div className="lg:col-span-4 bg-[#123832] rounded-3xl p-6 text-[#FAF6EE] flex flex-col justify-between gap-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-xs font-semibold text-[#A7DFCE]">Ngày hôm nay</div>
                            <div className="text-3xl font-extrabold mt-1">{todayLabel}</div>
                          </div>
                          <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center">
                            <Calendar className="w-6 h-6 text-[#A7DFCE]" />
                          </div>
                        </div>
                        <p className="text-sm text-[#D5EFE6]">
                          Bạn có <b>{patientAppointments.length}</b> lịch hẹn sắp tới. Có thể tham gia tư vấn video ngay trên ứng dụng.
                        </p>
                        <button
                          onClick={() => setApptView('list')}
                          className="w-full py-3 rounded-2xl bg-[#FAF6EE] text-[#123832] text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <span>Xem tất cả lịch hẹn</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Lưới Bác sĩ nổi bật (Top Doctors) */}
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-extrabold text-[#123832]">
                          Đội ngũ Bác sĩ nổi bật ({filteredApptDoctors.length})
                        </h3>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                        {filteredApptDoctors.map((doc) => (
                          <div
                            key={doc.id}
                            className="bg-[#FAF6EE] rounded-3xl p-6 border border-[#E2DAC7] hover:border-[#1E5F54] transition flex flex-col items-center text-center justify-between gap-4"
                          >
                            <div className="flex flex-col items-center">
                              <div className="relative">
                                <SmartImage
                                  src={doc.avatar}
                                  alt={doc.name}
                                  className="w-24 h-24 rounded-full object-cover border-4 border-[#F3EDE0]"
                                />
                                <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FAF6EE] border border-[#E2DAC7] text-xs font-extrabold text-[#123832] shadow-sm">
                                  <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                                  {doc.rating}
                                </span>
                              </div>
                              <h4 className="text-base font-extrabold text-[#123832] mt-4">BS. {doc.name}</h4>
                              <p className="text-xs font-semibold text-[#4A5D58] mt-0.5">{doc.title}</p>
                              <div className="text-xs text-[#1E5F54] font-bold mt-2">
                                {doc.expYears} năm kinh nghiệm • {doc.patientsCount} bệnh nhân
                              </div>
                            </div>

                            <button
                              onClick={() => {
                                setSelectedApptDoc(doc);
                                setSelectedApptSlot('09:30');
                                setApptView('detail');
                              }}
                              className="w-full py-3 rounded-2xl bg-[#123832] hover:bg-[#1E5F54] text-[#FAF6EE] text-sm font-bold transition cursor-pointer"
                            >
                              Đặt tư vấn
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* BƯỚC 2: CHI TIẾT BÁC SĨ + CHỌN KHUNG GIỜ + CHỌN GÓI TƯ VẤN */}
                {apptView === 'detail' && selectedApptDoc && (
                  <div className="max-w-3xl mx-auto bg-[#FAF6EE] rounded-3xl p-6 sm:p-8 border border-[#E2DAC7] space-y-6 nc-fade-up">
                    <button
                      onClick={() => setApptView('discover')}
                      className="inline-flex items-center gap-1.5 text-sm font-bold text-[#4A5D58] hover:text-[#123832] cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" /> Quay lại danh sách bác sĩ
                    </button>

                    {/* Header thông tin bác sĩ */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                      <SmartImage
                        src={selectedApptDoc.avatar}
                        alt={selectedApptDoc.name}
                        className="w-24 h-24 rounded-3xl object-cover border-2 border-[#E2DAC7] shrink-0"
                      />
                      <div>
                        <h2 className="text-2xl font-extrabold text-[#123832]">BS. {selectedApptDoc.name}</h2>
                        <div className="text-sm font-semibold text-[#1E5F54] mt-0.5">{selectedApptDoc.title}</div>
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A5D58] mt-1.5">
                          <MapPin className="w-3.5 h-3.5" />
                          <span>{selectedApptDoc.hospital}</span>
                        </div>
                      </div>
                    </div>

                    {/* 3 ô chỉ số ngang giống video (Rating / Experience / Patients) */}
                    <div className="grid grid-cols-3 gap-3">
                      <div className="rounded-2xl bg-[#F3EDE0] border border-[#E2DAC7] p-4 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#D97706] flex items-center justify-center shrink-0">
                          <Star className="w-5 h-5 fill-[#F59E0B] text-[#F59E0B]" />
                        </div>
                        <div>
                          <div className="text-base font-extrabold text-[#123832]">{selectedApptDoc.rating}</div>
                          <div className="text-xs text-[#4A5D58]">Đánh giá</div>
                        </div>
                      </div>
                      <div className="rounded-2xl bg-[#F3EDE0] border border-[#E2DAC7] p-4 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#E8F1EE] text-[#1E5F54] flex items-center justify-center shrink-0">
                          <Award className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="text-base font-extrabold text-[#123832]">{selectedApptDoc.expYears} năm</div>
                          <div className="text-xs text-[#4A5D58]">Kinh nghiệm</div>
                        </div>
                      </div>
                      <div className="rounded-2xl bg-[#F3EDE0] border border-[#E2DAC7] p-4 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#E8F1EE] text-[#123832] flex items-center justify-center shrink-0">
                          <Users className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="text-base font-extrabold text-[#123832]">{selectedApptDoc.patientsCount}</div>
                          <div className="text-xs text-[#4A5D58]">Bệnh nhân</div>
                        </div>
                      </div>
                    </div>

                    {/* Chọn ngày & Khung giờ trống (Today Availability) */}
                    <div className="rounded-2xl bg-[#F3EDE0] border border-[#E2DAC7] p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-sm font-extrabold text-[#123832]">
                          <Calendar className="w-4 h-4 text-[#1E5F54]" />
                          <span>Lịch trống theo ngày</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="date"
                            aria-label="Chọn ngày khám"
                            value={newApptDate}
                            onChange={(e) => setNewApptDate(e.target.value)}
                            className="px-3 py-1.5 rounded-xl bg-[#FAF6EE] border border-[#DDD3BD] text-xs font-bold text-[#123832]"
                          />
                          <span className="px-3 py-1 rounded-full bg-[#E8F1EE] text-[#1E5F54] text-xs font-bold">
                            4 khung trống
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2.5">
                        {timeSlots.map((slot) => {
                          const active = selectedApptSlot === slot.time;
                          return (
                            <button
                              key={slot.time}
                              type="button"
                              disabled={!slot.available}
                              onClick={() => setSelectedApptSlot(slot.time)}
                              className={`py-3 rounded-xl text-sm font-bold transition ${
                                !slot.available
                                  ? 'bg-[#E6DEC8]/60 text-[#8A9A95] cursor-not-allowed line-through'
                                  : active
                                  ? 'bg-[#1E5F54] text-[#FAF6EE] shadow-md cursor-pointer'
                                  : 'bg-[#FAF6EE] text-[#123832] border border-[#DDD3BD] hover:border-[#1E5F54] cursor-pointer'
                              }`}
                            >
                              {slot.time}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Chọn hình thức tư vấn (Weekly Save 10% vs One time) */}
                    <div className="space-y-3">
                      <div className="text-sm font-extrabold text-[#123832]">Chọn hình thức tư vấn</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <button
                          type="button"
                          onClick={() => setSelectedApptPlan('weekly')}
                          className={`text-left p-5 rounded-2xl border-2 transition cursor-pointer ${
                            selectedApptPlan === 'weekly'
                              ? 'bg-[#E8F1EE] border-[#1E5F54]'
                              : 'bg-[#F3EDE0] border-transparent hover:border-[#DDD3BD]'
                          }`}
                        >
                          <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#1E5F54] text-white text-xs font-bold">
                            Tiết kiệm 10%
                          </span>
                          <div className="text-lg font-extrabold text-[#123832] mt-2">Theo tuần</div>
                          <div className="text-xs text-[#4A5D58] mt-1">
                            4 buổi/tháng • Chỉnh thực đơn liên tục • <b>{selectedApptDoc.feeWeekly}</b>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setSelectedApptPlan('once')}
                          className={`text-left p-5 rounded-2xl border-2 transition cursor-pointer ${
                            selectedApptPlan === 'once'
                              ? 'bg-[#E8F1EE] border-[#1E5F54]'
                              : 'bg-[#F3EDE0] border-transparent hover:border-[#DDD3BD]'
                          }`}
                        >
                          <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FAF6EE] border border-[#DDD3BD] text-[#4A5D58] text-xs font-bold">
                            Linh hoạt
                          </span>
                          <div className="text-lg font-extrabold text-[#123832] mt-2">Tư vấn 1 buổi</div>
                          <div className="text-xs text-[#4A5D58] mt-1">
                            Khám & đánh giá thực đơn 30 phút • <b>{selectedApptDoc.feeOnce}</b>
                          </div>
                        </button>
                      </div>
                    </div>

                    <input
                      aria-label="Ghi chú triệu chứng hoặc nội dung muốn hỏi"
                      value={newApptNote}
                      onChange={(e) => setNewApptNote(e.target.value)}
                      placeholder="Ghi chú thêm cho bác sĩ (không bắt buộc)..."
                      className="w-full px-4 py-3 rounded-2xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm outline-none focus:border-[#1E5F54]"
                    />

                    {/* Nút Đặt lịch tư vấn có icon mũi tên tròn bên trái giống video */}
                    <button
                      onClick={handleBookConsultation}
                      className="w-full p-2 pr-6 rounded-full bg-[#123832] hover:bg-[#1E5F54] text-[#FAF6EE] text-base font-extrabold flex items-center justify-between transition shadow-lg cursor-pointer"
                    >
                      <span className="w-11 h-11 rounded-full bg-[#1E5F54] border border-white/20 flex items-center justify-center">
                        <ArrowRight className="w-5 h-5" />
                      </span>
                      <span>Đặt lịch tư vấn ngay</span>
                      <span className="w-11" />
                    </button>
                  </div>
                )}

                {/* BƯỚC 3: XÁC NHẬN ĐẶT LỊCH THÀNH CÔNG (BOOKING CONFIRMED) */}
                {apptView === 'confirmed' && confirmedAppt && (
                  <div className="max-w-xl mx-auto bg-[#FAF6EE] rounded-3xl p-8 border border-[#E2DAC7] text-center space-y-6 nc-fade-up">
                    <div className="w-16 h-16 rounded-full bg-[#E6F4EE] text-[#1E5F54] flex items-center justify-center mx-auto">
                      <CheckCircle2 className="w-9 h-9" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-extrabold text-[#123832]">Đặt lịch thành công!</h2>
                      <p className="text-sm text-[#4A5D58] mt-1">
                        Lịch hẹn tư vấn của bạn đã được xác nhận. Chi tiết bên dưới:
                      </p>
                    </div>

                    <div className="rounded-2xl bg-[#F3EDE0] border border-[#E2DAC7] p-5 text-left space-y-3 text-sm">
                      <div className="flex justify-between py-1.5 border-b border-[#E2DAC7]">
                        <span className="text-[#4A5D58]">Bác sĩ</span>
                        <b className="text-[#123832]">{confirmedAppt.doctorName}</b>
                      </div>
                      <div className="flex justify-between py-1.5 border-b border-[#E2DAC7]">
                        <span className="text-[#4A5D58]">Ngày hẹn</span>
                        <b className="text-[#123832]">{confirmedAppt.date}</b>
                      </div>
                      <div className="flex justify-between py-1.5 border-b border-[#E2DAC7]">
                        <span className="text-[#4A5D58]">Khung giờ</span>
                        <b className="text-[#1E5F54]">{confirmedAppt.slot}</b>
                      </div>
                      <div className="flex justify-between py-1.5">
                        <span className="text-[#4A5D58]">Hình thức</span>
                        <b className="text-[#123832] text-right max-w-[60%]">{confirmedAppt.location || 'Tư vấn trực tuyến'}</b>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3">
                      <button
                        onClick={() => startVideoCall(confirmedAppt)}
                        className="flex-1 py-3.5 rounded-full bg-[#1E5F54] text-[#FAF6EE] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Video className="w-4 h-4" />
                        <span>Thử phòng gọi Video</span>
                      </button>
                      <button
                        onClick={() => setApptView('list')}
                        className="flex-1 py-3.5 rounded-full bg-[#123832] text-[#FAF6EE] text-sm font-bold cursor-pointer"
                      >
                        Xem tất cả lịch hẹn
                      </button>
                    </div>
                  </div>
                )}

                {/* BƯỚC 4: DANH SÁCH TẤT CẢ LỊCH HẸN CÓ NÚT GỌI VIDEO (ALL APPOINTMENTS) */}
                {apptView === 'list' && (
                  <div className="max-w-3xl mx-auto bg-[#FAF6EE] rounded-3xl p-6 sm:p-8 border border-[#E2DAC7] space-y-6 nc-fade-up">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-xl font-extrabold text-[#123832]">Tất cả lịch hẹn</h2>
                        <p className="text-sm text-[#4A5D58]">Bấm biểu tượng camera để vào phòng tư vấn trực tuyến</p>
                      </div>
                      <button
                        onClick={() => setApptView('discover')}
                        className="px-4 py-2 rounded-full bg-[#1E5F54] text-[#FAF6EE] text-xs font-bold cursor-pointer"
                      >
                        + Đặt lịch mới
                      </button>
                    </div>

                    <div className="space-y-3">
                      {patientAppointments.map((ap) => (
                        <div
                          key={ap.id}
                          className="p-4 rounded-2xl bg-[#F3EDE0] border border-[#E2DAC7] flex items-center justify-between gap-4"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <SmartImage
                              src={ap.doctorAvatar || doctors[0].avatar}
                              alt={ap.doctorName}
                              className="w-12 h-12 rounded-full object-cover shrink-0 border-2 border-[#FAF6EE]"
                            />
                            <div className="min-w-0">
                              <div className="text-sm font-extrabold text-[#123832] truncate">{ap.doctorName}</div>
                              <div className="text-xs font-semibold text-[#1E5F54] mt-0.5">
                                {ap.date} • {ap.slot}
                              </div>
                              <div className="text-xs text-[#4A5D58] truncate mt-0.5">{ap.type}</div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            <StatusBadge label={ap.status} tone={ap.status === 'Đã xác nhận' ? 'green' : 'amber'} />
                            <button
                              onClick={() => startVideoCall(ap)}
                              aria-label={`Gọi video với ${ap.doctorName}`}
                              className="w-11 h-11 rounded-full bg-[#1E5F54] hover:bg-[#123832] text-[#FAF6EE] flex items-center justify-center shadow transition cursor-pointer"
                            >
                              <Video className="w-5 h-5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* BƯỚC 5: PHÒNG GỌI VIDEO TƯ VẤN + CHAT TRỰC TIẾP GIỐNG VIDEO */}
                {apptView === 'call' && activeCallAppt && (
                  <div className="max-w-3xl mx-auto rounded-3xl overflow-hidden bg-[#0F2420] border border-[#244A42] shadow-2xl relative min-h-[560px] flex flex-col justify-between nc-fade-up">
                    {/* Ảnh nền video lớn của Bác sĩ */}
                    <SmartImage
                      src={activeCallAppt.doctorAvatar || doctors[0].avatar}
                      alt={activeCallAppt.doctorName}
                      className="absolute inset-0 w-full h-full object-cover object-top opacity-90"
                    />
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(12,34,30,0.65) 0%, rgba(12,34,30,0.12) 45%, rgba(12,34,30,0.82) 100%)'
                      }}
                    />

                    {/* Header cuộc gọi + khung PiP của Bệnh nhân */}
                    <div className="relative z-10 p-5 flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => setApptView('list')}
                          aria-label="Quay lại danh sách lịch hẹn"
                          className="w-10 h-10 rounded-full bg-black/35 text-white flex items-center justify-center cursor-pointer"
                        >
                          <ArrowLeft className="w-5 h-5" />
                        </button>
                        <div className="text-[#FAF6EE]">
                          <div className="text-base font-extrabold">{activeCallAppt.doctorName}</div>
                          <div className="text-xs font-semibold text-[#4ADE80] tabular-nums">
                            ● {formatTimer(callSeconds)}
                          </div>
                        </div>
                      </div>

                      <div className="relative w-24 h-32 sm:w-28 sm:h-36 rounded-2xl overflow-hidden border-2 border-[#FAF6EE]/80 shadow-xl bg-[#123832]">
                        <SmartImage
                          src={mainPatient.avatar}
                          alt={mainPatient.name}
                          className={`w-full h-full object-cover transition duration-300 ${
                            callCamOff ? 'opacity-15 blur-md' : 'opacity-100'
                          }`}
                        />
                        {callCamOff && (
                          <div className="absolute inset-0 flex flex-col items-center justify-center text-[#FAF6EE] gap-1">
                            <VideoOff className="w-5 h-5" />
                            <span className="text-[10px] font-bold">Đã tắt cam</span>
                          </div>
                        )}
                        <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-full bg-black/55 text-[10px] font-bold text-white">
                          Bạn
                        </span>
                      </div>
                    </div>

                    {/* Khung chat nổi trong cuộc gọi + Thanh điều khiển dưới cùng */}
                    <div className="relative z-10 p-5 space-y-4">
                      {callChatOpen && (
                        <div className="space-y-2.5 max-w-md">
                          <div className="space-y-2 max-h-40 overflow-y-auto">
                            {callMessages.map((cm) => (
                              <div
                                key={cm.id}
                                className={`px-4 py-2.5 rounded-2xl text-sm max-w-[85%] ${
                                  cm.sender === 'patient'
                                    ? 'bg-[#1E5F54] text-white ml-auto'
                                    : 'bg-[#FAF6EE]/95 text-[#123832]'
                                }`}
                              >
                                <div>{cm.text}</div>
                                <div className="text-[11px] opacity-75 mt-0.5">{cm.time}</div>
                              </div>
                            ))}
                          </div>

                          <div className="flex items-center gap-2 bg-[#FAF6EE] rounded-full p-1.5 pl-4 shadow-lg">
                            <input
                              aria-label="Nhập tin nhắn trong cuộc gọi"
                              value={callChatDraft}
                              onChange={(e) => setCallChatDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && callChatDraft.trim()) {
                                  setCallMessages((prev) => [
                                    ...prev,
                                    { id: `cm-${Date.now()}`, sender: 'patient', time: liveClockLabel, text: callChatDraft.trim() }
                                  ]);
                                  setCallChatDraft('');
                                }
                              }}
                              placeholder="Nhắn nhanh với bác sĩ..."
                              className="flex-1 bg-transparent text-sm text-[#123832] outline-none"
                            />
                            <button
                              onClick={() => {
                                if (!callChatDraft.trim()) return;
                                setCallMessages((prev) => [
                                  ...prev,
                                  { id: `cm-${Date.now()}`, sender: 'patient', time: liveClockLabel, text: callChatDraft.trim() }
                                ]);
                                setCallChatDraft('');
                              }}
                              className="w-9 h-9 rounded-full bg-[#1E5F54] text-white flex items-center justify-center cursor-pointer"
                            >
                              <Send className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-col items-center gap-3">
                        <button
                          onClick={() => {
                            setApptView('list');
                            showToast(`Đã kết thúc cuộc gọi tư vấn (${formatTimer(callSeconds)})`);
                          }}
                          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-extrabold shadow-lg cursor-pointer"
                        >
                          <PhoneOff className="w-4 h-4" />
                          <span>Kết thúc cuộc gọi</span>
                        </button>

                        <div className="inline-flex items-center gap-3 p-2 rounded-full bg-black/45 backdrop-blur-md border border-white/15">
                          <button
                            onClick={() => setCallMuted((m) => !m)}
                            aria-label={callMuted ? 'Bật micro' : 'Tắt micro'}
                            className={`w-11 h-11 rounded-full flex items-center justify-center transition cursor-pointer ${
                              callMuted ? 'bg-[#FAF6EE] text-[#123832]' : 'text-white hover:bg-white/15'
                            }`}
                          >
                            {callMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                          </button>
                          <button
                            onClick={() => setCallCamOff((c) => !c)}
                            aria-label={callCamOff ? 'Bật camera' : 'Tắt camera'}
                            className={`w-11 h-11 rounded-full flex items-center justify-center transition cursor-pointer ${
                              callCamOff ? 'bg-[#FAF6EE] text-[#123832]' : 'text-white hover:bg-white/15'
                            }`}
                          >
                            {callCamOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                          </button>
                          <button
                            onClick={() => setCallChatOpen((o) => !o)}
                            aria-label="Mở khung chat trong cuộc gọi"
                            className={`w-11 h-11 rounded-full flex items-center justify-center transition cursor-pointer ${
                              callChatOpen ? 'bg-[#1E5F54] text-white' : 'text-white hover:bg-white/15'
                            }`}
                          >
                            <MessageCircle className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* TAB 5: NHẮN TIN BÁC SĨ */}
          {patientTab === 'chat' && (
            <div className="max-w-3xl mx-auto bg-[#FAF6EE] rounded-2xl border border-[#E2DAC7] overflow-hidden flex flex-col h-[560px]">
              <div className="px-6 py-4 border-b border-[#E2DAC7] flex items-center gap-3">
                <SmartImage src={assignedDoctor.avatar} alt={assignedDoctor.name} className="w-10 h-10 rounded-full object-cover" />
                <div>
                  <div className="text-sm font-bold text-[#123832]">BS. {assignedDoctor.name}</div>
                  <div className="text-xs text-[#1E5F54] font-semibold">● Đang trực tuyến</div>
                </div>
              </div>

              <div className="flex-1 p-6 overflow-y-auto space-y-3 bg-[#F3EDE0]">
                {mainPatient.messages.map((m) => (
                  <div key={m.id} className={`flex ${m.sender === 'patient' ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[78%] px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                        m.sender === 'patient'
                          ? 'bg-[#1E5F54] text-[#FAF6EE]'
                          : 'bg-[#FAF6EE] border border-[#E2DAC7] text-[#123832]'
                      }`}
                    >
                      <div>{m.text}</div>
                      <div className={`text-xs mt-1 ${m.sender === 'patient' ? 'text-[#D5EFE6]' : 'text-[#4A5D58]'}`}>
                        {m.time}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-4 border-t border-[#E2DAC7] flex gap-2 bg-[#FAF6EE]">
                <input
                  aria-label="Nhập tin nhắn gửi bác sĩ"
                  value={chatDrafts['patient-p1'] || ''}
                  onChange={(e) => setChatDrafts((prev) => ({ ...prev, 'patient-p1': e.target.value }))}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendMessage('p1', 'patient')}
                  placeholder="Nhập tin nhắn gửi bác sĩ..."
                  className="flex-1 px-4 py-2.5 rounded-full bg-[#F3EDE0] border border-[#DDD3BD] text-sm outline-none"
                />
                <button
                  onClick={() => handleSendMessage('p1', 'patient')}
                  className="px-5 py-2.5 rounded-full bg-[#1E5F54] text-[#FAF6EE] text-sm font-bold cursor-pointer"
                >
                  Gửi
                </button>
              </div>
            </div>
          )}

          {/* TAB 6: HỒ SƠ & TẠM DỪNG */}
          {patientTab === 'profile' && (
            <div className="max-w-3xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bg-[#FAF6EE] rounded-2xl p-6 border border-[#E2DAC7] space-y-3">
                <h2 className="text-base font-bold text-[#123832]">Hồ sơ sức khỏe cá nhân</h2>
                <div className="text-sm space-y-2 text-[#4A5D58]">
                  <div className="flex justify-between py-2 border-b border-[#E6DEC8]"><span>Họ tên</span><b className="text-[#123832]">{mainPatient.name}</b></div>
                  <div className="flex justify-between py-2 border-b border-[#E6DEC8]"><span>Tuổi / Giới tính</span><b className="text-[#123832]">{mainPatient.age} tuổi • {mainPatient.gender}</b></div>
                  <div className="flex justify-between py-2 border-b border-[#E6DEC8]"><span>Chiều cao / Cân nặng</span><b className="text-[#123832]">{mainPatient.heightCm} cm • {latestWeight.value} kg</b></div>
                  <div className="flex justify-between py-2"><span>Mục tiêu</span><b className="text-[#1E5F54]">{mainPatient.diagnosis}</b></div>
                </div>
                <button
                  onClick={handleLogout}
                  className="w-full mt-2 py-2.5 rounded-xl bg-[#F3EDE0] hover:bg-[#E6DEC8] text-[#123832] text-sm font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Đăng xuất</span>
                </button>
              </div>

              <div className="bg-[#FAF6EE] rounded-2xl p-6 border border-[#E2DAC7] space-y-4">
                <h2 className="text-base font-bold text-[#123832]">Tạm dừng theo dõi</h2>
                {pauseRequested ? (
                  <div className="p-4 rounded-xl bg-[#FEF3C7] border border-[#FCD34D] text-sm text-[#92400E] space-y-2">
                    <div className="font-bold">Đã gửi yêu cầu tạm dừng theo dõi</div>
                    <div>Lý do: {pauseReason || 'Bận công tác ngắn ngày'}</div>
                    <button
                      onClick={() => {
                        setPauseRequested(false);
                        showToast('Đã tiếp tục lại lộ trình theo dõi');
                      }}
                      className="px-4 py-2 rounded-xl bg-[#FAF6EE] text-[#123832] font-bold cursor-pointer"
                    >
                      Hủy yêu cầu tạm dừng
                    </button>
                  </div>
                ) : (
                  <>
                    <textarea
                      aria-label="Lý do tạm dừng"
                      rows={3}
                      value={pauseReason}
                      onChange={(e) => setPauseReason(e.target.value)}
                      placeholder="Nhập lý do nếu bạn cần tạm dừng theo dõi ngắn hạn..."
                      className="w-full px-4 py-3 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm outline-none"
                    />
                    <button
                      onClick={() => {
                        setPauseRequested(true);
                        showToast('Đã gửi yêu cầu tạm dừng tới bác sĩ phụ trách');
                      }}
                      className="w-full py-3 rounded-xl bg-[#123832] text-[#FAF6EE] text-sm font-bold cursor-pointer"
                    >
                      Gửi yêu cầu tạm dừng
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    );
  };

  // ============================================================================
  // 5.5 GIAO DIỆN BÁC SĨ (DỮ LIỆU & CHAT RIÊNG TỪNG BỆNH NHÂN + XÁC NHẬN ĐÓNG PHIẾU)
  // ============================================================================
  const renderDoctorApp = () => {
    const currentDoctor = doctors.find((d) => d.id === 'd1') || doctors[0];
    const doctorPatients = patients.filter((p) => p.doctorId === 'd1');
    const selectedPatient = doctorPatients.find((p) => p.id === activePatientId) || doctorPatients[0] || activePatient;
    const activePrescribed = recipes.filter((r) => selectedPatient.prescriptionRecipeIds.includes(r.id));
    const activeBmi = (selectedPatient.weightKg / Math.pow(selectedPatient.heightCm / 100, 2)).toFixed(1);
    const activeBpMeta = getBpMeta(selectedPatient.bp.sys, selectedPatient.bp.dia, sysSettings.bpSysThreshold);
    const activeGlucMeta = getGlucoseMeta(selectedPatient.glucose.value, selectedPatient.glucose.context, sysSettings.glucoseThreshold);

    return (
      <div className="min-h-screen bg-[#EAE2D0] p-3 sm:p-6 pb-28">
        <div className="max-w-7xl mx-auto bg-[#F3EDE0] rounded-3xl overflow-hidden shadow-xl grid grid-cols-1 lg:grid-cols-12 min-h-[760px] border border-[#DDD3BD]">
          <aside className="lg:col-span-3 flex flex-col">
            <div className="bg-[#1E5F54] p-4 sm:p-6 text-[#FAF6EE] space-y-3 sm:space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-lg font-extrabold tracking-tight">NutriCare BS</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowProposeModal(true)}
                    aria-label="Đề xuất món ăn mới"
                    className="w-9 h-9 rounded-full bg-[#FAF6EE] text-[#123832] flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <button
                    onClick={handleLogout}
                    aria-label="Đăng xuất"
                    title="Đăng xuất"
                    className="lg:hidden w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-[#FAF6EE] flex items-center justify-center cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="text-xs font-bold text-[#D5EFE6]">Bệnh nhân phụ trách ({doctorPatients.length})</div>
              <div className="flex lg:flex-col gap-2 overflow-x-auto pb-1 lg:pb-0">
                {doctorPatients.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setActivePatientId(p.id)}
                    className={`shrink-0 lg:shrink w-56 lg:w-full p-2.5 rounded-xl flex items-center gap-2.5 text-left transition cursor-pointer ${
                      selectedPatient.id === p.id ? 'bg-white/20 border border-white/30' : 'hover:bg-white/10'
                    }`}
                  >
                    <SmartImage src={p.avatar} alt={p.name} className="w-9 h-9 rounded-full object-cover shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-bold truncate">{p.name}</div>
                      <div className="text-xs text-[#D5EFE6] truncate">{p.gender}, {p.age} tuổi • {p.compliance}%</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Sidebar dưới dùng đúng dữ liệu của selectedPatient */}
            <div className="flex-1 bg-[#123832] p-4 sm:p-6 text-[#FAF6EE] flex flex-col justify-between gap-4 sm:gap-5">
              <div className="space-y-4">
                <div className="hidden lg:block">
                  <div className="text-base font-bold">{selectedPatient.name}</div>
                  <div className="text-xs text-[#CBEAE0]">{selectedPatient.diagnosis} • Nhóm máu {selectedPatient.bloodType}</div>
                </div>

                <div className="hidden lg:grid grid-cols-2 gap-2.5">
                  <div className="bg-[#FAF6EE] rounded-xl p-3 text-[#123832]">
                    <div className="text-xs font-semibold text-[#4A5D58]">Nước uống</div>
                    <div className="text-sm font-extrabold mt-0.5">{selectedPatient.waterMl} ml</div>
                  </div>
                  <div className="bg-[#FAF6EE] rounded-xl p-3 text-[#123832]">
                    <div className="text-xs font-semibold text-[#4A5D58]">Cân nặng</div>
                    <div className="text-sm font-extrabold mt-0.5">{selectedPatient.weightKg} kg</div>
                  </div>
                </div>

                <div className="flex lg:flex-col gap-1.5 overflow-x-auto lg:pt-2">
                  {[
                    { id: 'overview', label: 'Tổng quan bệnh nhân' },
                    { id: 'prescription', label: 'Soạn phiếu thực đơn' },
                    { id: 'appointments', label: `Lịch hẹn (${appointments.length})` },
                    { id: 'chat', label: `Tin nhắn (${selectedPatient.messages.length})` }
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setDoctorTab(tab.id)}
                      className={`shrink-0 lg:w-full text-left px-4 py-2.5 rounded-xl text-sm font-semibold transition whitespace-nowrap cursor-pointer ${
                        doctorTab === tab.id ? 'bg-[#1E5F54] text-white' : 'text-[#D5EFE6] hover:bg-white/10'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="hidden lg:flex items-center justify-between gap-2 pt-3 border-t border-white/10">
                <div className="text-xs text-[#A7DFCE]">
                  BS. {currentDoctor.name} • {currentDoctor.cases}/{sysSettings.maxCasesPerDoctor} ca
                </div>
                <button
                  onClick={handleLogout}
                  aria-label="Đăng xuất"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-[#FAF6EE] transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Thoát</span>
                </button>
              </div>
            </div>
          </aside>

          <div key={`${selectedPatient.id}-${doctorTab}`} className="lg:col-span-9 p-6 sm:p-8 space-y-6 nc-fade-up">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold text-[#123832]">Hồ sơ: {selectedPatient.name}</h1>
                <p className="text-sm text-[#4A5D58]">
                  Trạng thái phiếu: <b className="text-[#1E5F54]">{selectedPatient.prescriptionStatus}</b>
                </p>
              </div>
              <button
                onClick={() => setShowProposeModal(true)}
                className="px-4 py-2.5 rounded-full bg-[#FAF6EE] border border-[#DDD3BD] hover:border-[#1E5F54] text-sm font-bold text-[#1E5F54] cursor-pointer"
              >
                + Đề xuất món mới
              </button>
            </div>

            {doctorTab === 'overview' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                <div className="md:col-span-5 space-y-4">
                  <div className="bg-[#FAF6EE] rounded-2xl p-5 border border-[#E2DAC7]">
                    <div className="text-sm font-semibold text-[#4A5D58]">Tuân thủ thực đơn</div>
                    <div className="text-3xl font-extrabold text-[#123832] mt-1">{selectedPatient.compliance}%</div>
                    <div className="h-2.5 rounded-full bg-[#E6DEC8] mt-3 overflow-hidden">
                      <div className="h-full rounded-full bg-[#1E5F54]" style={{ width: `${selectedPatient.compliance}%` }} />
                    </div>
                  </div>

                  <div className="bg-[#123832] rounded-2xl p-6 text-[#FAF6EE] space-y-3">
                    <div className="text-xs font-bold text-[#A7DFCE] uppercase">Sinh hiệu mới nhất</div>
                    <div className="text-3xl font-extrabold">{selectedPatient.weightKg} kg • BMI {activeBmi}</div>
                    <div className="flex flex-wrap gap-2">
                      <StatusBadge label={`HA ${selectedPatient.bp.sys}/${selectedPatient.bp.dia} (${activeBpMeta.label})`} tone={activeBpMeta.tone} />
                      <StatusBadge label={`ĐH ${selectedPatient.glucose.value} (${activeGlucMeta.label})`} tone={activeGlucMeta.tone} />
                    </div>
                    <button
                      onClick={() => setDoctorTab('prescription')}
                      className="px-4 py-2.5 rounded-full bg-[#FAF6EE] text-[#123832] text-sm font-bold cursor-pointer"
                    >
                      Điều chỉnh phiếu thực đơn →
                    </button>
                  </div>
                </div>

                <div className="md:col-span-7 space-y-4">
                  <div className="bg-[#FAF6EE] rounded-2xl p-5 border border-[#E2DAC7] space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="text-base font-bold text-[#123832]">Món đang kê ({activePrescribed.length} món)</div>
                      <button
                        onClick={() =>
                          setConfirmAction({
                            title: 'Xác nhận đóng phiếu thực đơn?',
                            message: `Bạn có chắc muốn đóng phiếu thực đơn hiện tại của ${selectedPatient.name}?`,
                            confirmLabel: 'Đóng phiếu',
                            onConfirm: () => {
                              setPatients((prev) =>
                                prev.map((p) => (p.id === selectedPatient.id ? { ...p, prescriptionStatus: 'Đã đóng phiếu' } : p))
                              );
                              showToast(`Đã đóng phiếu thực đơn của ${selectedPatient.name}`);
                            }
                          })
                        }
                        className="px-3.5 py-2 rounded-xl bg-[#FEE2E2] text-[#991B1B] text-xs font-bold cursor-pointer"
                      >
                        Đóng phiếu
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {activePrescribed.map((r) => (
                        <div key={r.id} className="p-3 rounded-xl bg-[#F3EDE0] border border-[#E2DAC7] text-sm">
                          <div className="font-bold text-[#123832]">{r.name}</div>
                          <div className="text-xs text-[#4A5D58] mt-0.5">{r.mealSlot} • {r.kcal} kcal</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {doctorTab === 'prescription' && (
              <div className="space-y-5">
                <div className="bg-[#FAF6EE] rounded-2xl p-5 border border-[#E2DAC7] space-y-3">
                  <div className="text-base font-bold text-[#123832]">Áp nhanh Thư viện Thực đơn mẫu</div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {MEAL_PLAN_TEMPLATES.map((tpl) => (
                      <div key={tpl.id} className="p-4 rounded-xl bg-[#F3EDE0] border border-[#E2DAC7] flex flex-col justify-between gap-3">
                        <div>
                          <div className="text-sm font-bold text-[#123832]">{tpl.name}</div>
                          <div className="text-xs text-[#4A5D58] mt-1">{tpl.desc}</div>
                        </div>
                        <button
                          onClick={() => {
                            setPatients((prev) =>
                              prev.map((p) =>
                                p.id === selectedPatient.id ? { ...p, prescriptionRecipeIds: [...tpl.recipeIds], prescriptionStatus: 'Đang áp dụng' } : p
                              )
                            );
                            addAuditLog('BS. Trần Minh Khôi', `Áp dụng ${tpl.name} cho ${selectedPatient.name}`, 'Thực đơn');
                            showToast(`Đã áp dụng ${tpl.name}`);
                          }}
                          className="w-full py-2.5 rounded-xl bg-[#1E5F54] text-[#FAF6EE] text-xs font-bold cursor-pointer"
                        >
                          Áp dụng mẫu này
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-[#FAF6EE] rounded-2xl p-5 border border-[#E2DAC7] space-y-3">
                  <div className="text-base font-bold text-[#123832]">Chọn / Bỏ món trong phiếu thực đơn</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {recipes.map((r) => {
                      const checked = selectedPatient.prescriptionRecipeIds.includes(r.id);
                      return (
                        <button
                          key={r.id}
                          onClick={() => {
                            setPatients((prev) =>
                              prev.map((p) => {
                                if (p.id !== selectedPatient.id) return p;
                                const exists = p.prescriptionRecipeIds.includes(r.id);
                                return {
                                  ...p,
                                  prescriptionRecipeIds: exists
                                    ? p.prescriptionRecipeIds.filter((id) => id !== r.id)
                                    : [...p.prescriptionRecipeIds, r.id]
                                };
                              })
                            );
                            showToast('Đã cập nhật phiếu thực đơn');
                          }}
                          className={`p-3.5 rounded-xl border text-left flex items-center justify-between gap-3 transition cursor-pointer ${
                            checked ? 'bg-[#E8F1EE] border-[#1E5F54]' : 'bg-[#F3EDE0] border-[#E2DAC7]'
                          }`}
                        >
                          <div>
                            <div className="text-sm font-bold text-[#123832]">{r.name}</div>
                            <div className="text-xs text-[#4A5D58]">{r.mealSlot} • {r.kcal} kcal</div>
                          </div>
                          <span className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 ${checked ? 'bg-[#1E5F54] text-white' : 'bg-[#FAF6EE] text-[#364A45]'}`}>
                            {checked ? 'Đang kê ✓' : '+ Kê món'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {doctorTab === 'appointments' && (
              <div className="bg-[#FAF6EE] rounded-2xl p-6 border border-[#E2DAC7] space-y-3">
                <div className="text-base font-bold text-[#123832]">Danh sách lịch hẹn khám</div>
                {appointments.map((ap) => (
                  <div key={ap.id} className="p-4 rounded-xl bg-[#F3EDE0] border border-[#E2DAC7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-[#123832]">{ap.patientName} — {ap.type}</div>
                      <div className="text-xs text-[#4A5D58]">{ap.date} lúc {ap.slot} • <b>{ap.status}</b></div>
                    </div>
                    {ap.status === 'Chờ xác nhận' && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            setAppointments((prev) => prev.map((a) => (a.id === ap.id ? { ...a, status: 'Đã xác nhận' } : a)));
                            showToast(`Đã xác nhận lịch hẹn của ${ap.patientName}`);
                          }}
                          className="px-4 py-2 rounded-xl bg-[#1E5F54] text-white text-xs font-bold cursor-pointer"
                        >
                          Xác nhận
                        </button>
                        <button
                          onClick={() => {
                            setAppointments((prev) => prev.filter((a) => a.id !== ap.id));
                            showToast(`Đã hủy lịch hẹn của ${ap.patientName}`);
                          }}
                          className="px-4 py-2 rounded-xl bg-[#FAF6EE] border border-[#DDD3BD] text-xs font-bold text-[#4A5D58] cursor-pointer"
                        >
                          Từ chối
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {doctorTab === 'chat' && (
              <div className="bg-[#FAF6EE] rounded-2xl border border-[#E2DAC7] overflow-hidden flex flex-col h-[500px]">
                <div className="flex-1 p-5 overflow-y-auto space-y-3 bg-[#F3EDE0]">
                  {selectedPatient.messages.map((m) => (
                    <div key={m.id} className={`flex ${m.sender === 'doctor' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[78%] px-4 py-3 rounded-2xl text-sm ${m.sender === 'doctor' ? 'bg-[#1E5F54] text-white' : 'bg-[#FAF6EE] border border-[#E2DAC7] text-[#123832]'}`}>
                        <div>{m.text}</div>
                        <div className={`text-xs mt-1 ${m.sender === 'doctor' ? 'text-[#D5EFE6]' : 'text-[#4A5D58]'}`}>{m.time}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="p-4 border-t border-[#E2DAC7] flex gap-2 bg-[#FAF6EE]">
                  <input
                    aria-label="Nhắn tin tư vấn bệnh nhân"
                    value={chatDrafts[`doctor-${selectedPatient.id}`] || ''}
                    onChange={(e) =>
                      setChatDrafts((prev) => ({ ...prev, [`doctor-${selectedPatient.id}`]: e.target.value }))
                    }
                    onKeyDown={(e) => e.key === 'Enter' && handleSendMessage(selectedPatient.id, 'doctor')}
                    placeholder={`Nhắn tin tới ${selectedPatient.name}...`}
                    className="flex-1 px-4 py-2.5 rounded-full bg-[#F3EDE0] border border-[#DDD3BD] text-sm outline-none"
                  />
                  <button
                    onClick={() => handleSendMessage(selectedPatient.id, 'doctor')}
                    className="px-5 py-2.5 rounded-full bg-[#1E5F54] text-white text-sm font-bold cursor-pointer"
                  >
                    Gửi
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  // ============================================================================
  // 5.6 GIAO DIỆN TRƯỞNG KHOA (NỀN ĐẬM CONTRAST CAO CHO KPI + TÌM KIẾM & XUẤT BÁO CÁO THẬT)
  // ============================================================================
  const renderHeadDoctorApp = () => {
    const totalCases = doctors.reduce((s, d) => s + d.cases, 0);
    const totalCapacity = doctors.length * sysSettings.maxCasesPerDoctor;
    const occupancyPct = Math.round((totalCases / Math.max(1, totalCapacity)) * 100);
    const availableSlots = Math.max(0, totalCapacity - totalCases);
    const totalPendingAlerts = pendingIntakes.length + proposedFoods.length;

    const filteredIntakes = pendingIntakes.filter((item) =>
      item.name.toLowerCase().includes(headSearch.toLowerCase()) ||
      item.conditions.join(' ').toLowerCase().includes(headSearch.toLowerCase())
    );
    const filteredProposed = proposedFoods.filter((f) =>
      f.name.toLowerCase().includes(headSearch.toLowerCase())
    );
    const filteredDoctors = doctors.filter((d) =>
      d.name.toLowerCase().includes(headSearch.toLowerCase()) ||
      d.title.toLowerCase().includes(headSearch.toLowerCase())
    );

    const admissionSeriesMap = {
      day: {
        total: '148',
        trend: '+8.2% so với hôm qua',
        points: [
          { time: '08:00', val: 14 },
          { time: '10:00', val: 28 },
          { time: '12:00', val: 36 },
          { time: '13:00', val: 42, peak: true },
          { time: '15:00', val: 32 },
          { time: '17:00', val: 22 }
        ]
      },
      week: {
        total: '842',
        trend: '+11.4% so với tuần trước',
        points: [
          { time: 'T2', val: 24 },
          { time: 'T3', val: 31 },
          { time: 'T4', val: 42, peak: true },
          { time: 'T5', val: 35 },
          { time: 'T6', val: 33 },
          { time: 'T7', val: 26 }
        ]
      },
      month: {
        total: '3.240',
        trend: '+14.6% so với tháng trước',
        points: [
          { time: 'Tuần 1', val: 28 },
          { time: 'Tuần 2', val: 35 },
          { time: 'Tuần 3', val: 42, peak: true },
          { time: 'Tuần 4', val: 37 }
        ]
      }
    };
    const activeSeries = admissionSeriesMap[headChartRange];

    return (
      <div className="min-h-screen bg-[#F3EDE0] pb-28">
        {/* Khối Header + KPI đặt trọn trên nền xanh đậm để chữ trắng luôn đạt contrast ≥ 7:1 (P0) */}
        <div className="bg-[#123832] text-[#FAF6EE] px-4 sm:px-7 pt-5 pb-10">
          <div className="max-w-[1320px] mx-auto space-y-6">
            <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#FAF6EE] text-[#123832] flex items-center justify-center font-extrabold">
                  N
                </div>
                <div>
                  <div className="text-base font-bold leading-tight">NutriCare</div>
                  <div className="text-xs text-[#A7DFCE] font-semibold">Khoa Dinh dưỡng</div>
                </div>
              </div>

              <nav className="inline-flex items-center gap-1 p-1.5 rounded-full bg-white/10 border border-white/15 overflow-x-auto max-w-full">
                {[
                  { id: 'overview', label: 'Tổng quan' },
                  { id: 'intake', label: `Tiếp nhận (${pendingIntakes.length})` },
                  { id: 'foods', label: `Duyệt món (${proposedFoods.length})` },
                  { id: 'staff', label: 'Đội ngũ' }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setHeadTab(tab.id)}
                    className={`px-4 py-2 rounded-full text-sm font-semibold transition whitespace-nowrap cursor-pointer ${
                      headTab === tab.id ? 'bg-[#FAF6EE] text-[#123832] font-bold' : 'text-[#E6F4EE] hover:bg-white/10'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </nav>

              <div className="flex items-center gap-2.5">
                <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/12 border border-white/20 w-full sm:w-60">
                  <Search className="w-4 h-4 text-[#D5EFE6] shrink-0" />
                  <input
                    aria-label="Tìm bệnh nhân, bác sĩ, món ăn"
                    value={headSearch}
                    onChange={(e) => setHeadSearch(e.target.value)}
                    placeholder="Tìm hồ sơ, bác sĩ..."
                    className="w-full bg-transparent outline-none text-sm text-white placeholder:text-[#B5D4CA]"
                  />
                </div>
                <button
                  onClick={handleExportHeadReport}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#FAF6EE] text-[#123832] text-xs font-bold shrink-0 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Xuất báo cáo</span>
                </button>
                <button
                  onClick={handleLogout}
                  aria-label="Đăng xuất"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/12 hover:bg-white/20 border border-white/20 text-[#FAF6EE] text-xs font-bold shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Đăng xuất</span>
                </button>
              </div>
            </header>

            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/12 text-xs font-semibold text-[#D5EFE6]">
                <span className="w-2 h-2 rounded-full bg-[#4ADE80]" />
                <span>Trực tuyến • {todayLabel} • {liveClockLabel}</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-light text-[#FAF6EE]">Tổng quan Khoa Dinh dưỡng</h1>
              <p className="text-sm text-[#D5EFE6]">
                {greetingText}, PGS.TS. Nguyễn Hoàng Nam — tình hình hoạt động toàn khoa ngay lúc này.
              </p>
            </div>

            {/* 4 Thẻ KPI nền tối rõ nét */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="rounded-2xl bg-[#1B4D45] border border-white/15 p-5">
                <div className="text-xs font-semibold text-[#CBEAE0]">Tổng bệnh nhân</div>
                <div className="text-3xl font-extrabold text-white mt-1 tabular-nums">{totalCases}</div>
                <div className="text-xs text-[#A7DFCE] mt-1">Đang theo dõi tích cực</div>
              </div>
              <div className="rounded-2xl bg-[#1B4D45] border border-white/15 p-5">
                <div className="text-xs font-semibold text-[#CBEAE0]">Công suất tiếp nhận</div>
                <div className="text-3xl font-extrabold text-white mt-1 tabular-nums">{occupancyPct}%</div>
                <div className="text-xs text-[#A7DFCE] mt-1">Còn {availableSlots} suất trống</div>
              </div>
              <div className="rounded-2xl bg-[#1B4D45] border border-white/15 p-5">
                <div className="text-xs font-semibold text-[#CBEAE0]">Tuân thủ toàn khoa</div>
                <div className="text-3xl font-extrabold text-white mt-1 tabular-nums">91%</div>
                <div className="text-xs text-[#A7DFCE] mt-1">+4% so với tuần trước</div>
              </div>
              <button
                onClick={() => setHeadTab('intake')}
                className="text-left rounded-2xl bg-[#1B4D45] hover:bg-[#235F55] border border-white/15 p-5 transition cursor-pointer"
              >
                <div className="text-xs font-semibold text-[#CBEAE0]">Chờ phê duyệt</div>
                <div className="text-3xl font-extrabold text-white mt-1 tabular-nums">{totalPendingAlerts}</div>
                <div className="text-xs text-[#FCD34D] mt-1">{pendingIntakes.length} hồ sơ • {proposedFoods.length} món mới</div>
              </button>
            </div>
          </div>
        </div>

        <div className="max-w-[1320px] mx-auto px-4 sm:px-7 pt-6">
          {headTab === 'overview' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 nc-fade-up">
              <div className="lg:col-span-7 bg-[#FAF6EE] rounded-2xl p-6 border border-[#E2DAC7] space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-[#123832]">Lượt ghi nhận theo dõi</h2>
                    <div className="text-sm text-[#4A5D58]">{activeSeries.total} lượt • {activeSeries.trend}</div>
                  </div>
                  <div className="inline-flex p-1 rounded-full bg-[#F3EDE0] text-xs font-bold">
                    {[{ id: 'day', label: 'Ngày' }, { id: 'week', label: 'Tuần' }, { id: 'month', label: 'Tháng' }].map((rng) => (
                      <button
                        key={rng.id}
                        onClick={() => setHeadChartRange(rng.id)}
                        className={`px-3 py-1.5 rounded-full cursor-pointer ${
                          headChartRange === rng.id ? 'bg-[#123832] text-white' : 'text-[#4A5D58]'
                        }`}
                      >
                        {rng.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Biểu đồ cột nhất quán 1 màu series + hiện số rõ ràng (P2) */}
                <div className="grid gap-3 items-end h-44 pt-6 border-b border-[#E2DAC7] pb-2" style={{ gridTemplateColumns: `repeat(${activeSeries.points.length}, minmax(0, 1fr))` }}>
                  {activeSeries.points.map((pt) => (
                    <div key={pt.time} className="flex flex-col items-center justify-end h-full gap-1.5">
                      <span className="text-xs font-bold text-[#123832]">{pt.val}</span>
                      <div
                        style={{ height: `${Math.round((pt.val / 45) * 100)}%` }}
                        className={`w-8 rounded-t-xl transition-all ${pt.peak ? 'bg-[#123832]' : 'bg-[#1E5F54]/75'}`}
                      />
                    </div>
                  ))}
                </div>
                <div className="grid gap-3 text-xs font-semibold text-[#4A5D58] text-center" style={{ gridTemplateColumns: `repeat(${activeSeries.points.length}, minmax(0, 1fr))` }}>
                  {activeSeries.points.map((pt) => (
                    <span key={pt.time}>{pt.time}</span>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 bg-[#FAF6EE] rounded-2xl p-6 border border-[#E2DAC7] space-y-4">
                <h2 className="text-base font-bold text-[#123832]">Đội ngũ Bác sĩ & Tải công việc</h2>
                <div className="space-y-4">
                  {filteredDoctors.map((d) => (
                    <div key={d.id} className="p-4 rounded-xl bg-[#F3EDE0] border border-[#E2DAC7] space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <SmartImage src={d.avatar} alt={d.name} className="w-10 h-10 rounded-full object-cover" />
                          <div>
                            <div className="text-sm font-bold text-[#123832]">BS. {d.name}</div>
                            <div className="text-xs text-[#4A5D58]">{d.title}</div>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-[#1E5F54]">{d.cases}/{sysSettings.maxCasesPerDoctor} ca</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#E2DAC7] overflow-hidden">
                        <div className="h-full rounded-full bg-[#1E5F54]" style={{ width: `${Math.min(100, (d.cases / sysSettings.maxCasesPerDoctor) * 100)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {headTab === 'intake' && (
            <div className="bg-[#FAF6EE] rounded-2xl p-6 border border-[#E2DAC7] space-y-4 nc-fade-up">
              <h2 className="text-base font-bold text-[#123832]">Hàng chờ tiếp nhận hồ sơ mới ({filteredIntakes.length})</h2>
              {filteredIntakes.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#4A5D58]">Không còn hồ sơ chờ duyệt phù hợp.</div>
              ) : (
                filteredIntakes.map((item) => (
                  <div key={item.id} className="p-5 rounded-xl bg-[#F3EDE0] border border-[#E2DAC7] space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-base font-bold text-[#123832]">{item.name} • {item.age} tuổi • BMI {item.bmi}</div>
                        <div className="text-sm text-[#1E5F54] font-semibold mt-0.5">{item.conditions.join(' • ')}</div>
                        <div className="text-sm text-[#4A5D58] mt-1">Mục tiêu: {item.goal}</div>
                        <div className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D]">
                          <span>Dị ứng / kiêng kỵ: {item.allergies || 'Không có'}</span>
                        </div>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-[#FAF6EE] text-xs font-semibold text-[#4A5D58]">{item.submittedAt}</span>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#E2DAC7]">
                      <select
                        aria-label={`Chọn bác sĩ phụ trách cho ${item.name}`}
                        value={assignDoctorChoice[item.id] || 'd1'}
                        onChange={(e) => setAssignDoctorChoice((prev) => ({ ...prev, [item.id]: e.target.value }))}
                        className="px-3.5 py-2.5 rounded-xl bg-[#FAF6EE] border border-[#DDD3BD] text-sm font-semibold text-[#123832]"
                      >
                        {doctors.map((d) => (
                          <option key={d.id} value={d.id}>BS. {d.name} ({d.cases}/{sysSettings.maxCasesPerDoctor} ca)</option>
                        ))}
                      </select>
                      <button
                        onClick={() => handleApproveIntake(item)}
                        className="px-5 py-2.5 rounded-full bg-[#1E5F54] text-[#FAF6EE] text-sm font-bold cursor-pointer"
                      >
                        Duyệt & Phân công
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {headTab === 'foods' && (
            <div className="bg-[#FAF6EE] rounded-2xl p-6 border border-[#E2DAC7] space-y-4 nc-fade-up">
              <h2 className="text-base font-bold text-[#123832]">Đề xuất món ăn chờ phê duyệt ({filteredProposed.length})</h2>
              {filteredProposed.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#4A5D58]">Tất cả đề xuất món ăn đã được xử lý.</div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredProposed.map((food) => (
                    <div key={food.id} className="p-5 rounded-xl bg-[#F3EDE0] border border-[#E2DAC7] space-y-3">
                      <div className="text-base font-bold text-[#123832]">{food.name}</div>
                      <div className="text-sm text-[#4A5D58]">{food.mealSlot} • {food.kcal} kcal • Đề xuất bởi {food.proposedBy}</div>
                      <div className="text-sm text-[#2A3F3A]">{food.doctorTip}</div>
                      <div className="flex gap-2 pt-2">
                        <button
                          onClick={() => {
                            setRecipes((prev) => [{ ...food, id: `r-${Date.now()}`, diets: ['Ít muối', 'Thanh đạm'] }, ...prev]);
                            setProposedFoods((prev) => prev.filter((f) => f.id !== food.id));
                            addAuditLog('PGS.TS. Nguyễn Hoàng Nam', `Phê duyệt món "${food.name}"`, 'Kho món ăn');
                            showToast(`Đã phê duyệt "${food.name}" vào kho món chung!`);
                          }}
                          className="flex-1 py-2.5 rounded-full bg-[#1E5F54] text-white text-sm font-bold cursor-pointer"
                        >
                          Phê duyệt vào kho
                        </button>
                        <button
                          onClick={() => {
                            setProposedFoods((prev) => prev.filter((f) => f.id !== food.id));
                            showToast(`Đã từ chối đề xuất "${food.name}"`);
                          }}
                          className="px-4 py-2.5 rounded-full bg-[#FAF6EE] border border-[#DDD3BD] text-sm font-bold text-[#4A5D58] cursor-pointer"
                        >
                          Từ chối
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {headTab === 'staff' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 nc-fade-up">
              {filteredDoctors.map((d) => (
                <div key={d.id} className="p-5 rounded-2xl bg-[#FAF6EE] border border-[#E2DAC7] space-y-4">
                  <div className="flex items-center gap-3">
                    <SmartImage src={d.avatar} alt={d.name} className="w-12 h-12 rounded-full object-cover" />
                    <div>
                      <div className="text-base font-bold text-[#123832]">BS. {d.name}</div>
                      <div className="text-xs text-[#4A5D58]">{d.title}</div>
                    </div>
                  </div>
                  <div className="text-sm text-[#364A45]">{d.bio}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  // ============================================================================
  // 5.7 GIAO DIỆN ADMIN (XÁC NHẬN HÀNH ĐỘNG NGUY HIỂM + CHẶN TỰ KHÓA/ĐỔI QUYỀN)
  // ============================================================================
  const renderAdminApp = () => {
    const filteredUsers = users.filter((u) => {
      const matchSearch =
        u.name.toLowerCase().includes(adminSearch.toLowerCase()) ||
        u.email.toLowerCase().includes(adminSearch.toLowerCase());
      const matchRole = adminRoleFilter === 'Tất cả' || u.role === adminRoleFilter;
      return matchSearch && matchRole;
    });

    return (
      <div className="min-h-screen bg-[#F3EDE0] py-8 px-4 sm:px-8 pb-28">
        <div className="max-w-6xl mx-auto space-y-6">
          <header className="bg-[#FAF6EE] rounded-2xl p-6 border border-[#E2DAC7] flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl font-bold text-[#123832]">Trung tâm Quản trị Hệ thống</h1>
              <p className="text-sm text-[#4A5D58] mt-1">Quản lý tài khoản, phân quyền, tham số y khoa và nhật ký kiểm toán</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'users', label: `Tài khoản (${users.length})` },
                { id: 'settings', label: 'Cấu hình & Danh mục' },
                { id: 'audit', label: `Nhật ký (${auditLogs.length})` }
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setAdminTab(t.id)}
                  className={`px-4 py-2 rounded-full text-sm font-bold cursor-pointer ${
                    adminTab === t.id ? 'bg-[#123832] text-[#FAF6EE]' : 'bg-[#F3EDE0] text-[#1E5F54]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FAF6EE] border border-[#DDD3BD] hover:border-[#1E5F54] text-[#123832] text-sm font-bold cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Đăng xuất</span>
              </button>
            </div>
          </header>

          {adminTab === 'users' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 nc-fade-up">
              <div className="lg:col-span-8 bg-[#FAF6EE] rounded-2xl p-6 border border-[#E2DAC7] space-y-4">
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    aria-label="Tìm tên hoặc email"
                    value={adminSearch}
                    onChange={(e) => setAdminSearch(e.target.value)}
                    placeholder="Tìm tên hoặc email..."
                    className="flex-1 px-4 py-2.5 rounded-full bg-[#F3EDE0] border border-[#DDD3BD] text-sm outline-none"
                  />
                  <select
                    aria-label="Lọc vai trò"
                    value={adminRoleFilter}
                    onChange={(e) => setAdminRoleFilter(e.target.value)}
                    className="px-4 py-2.5 rounded-full bg-[#F3EDE0] border border-[#DDD3BD] text-sm font-semibold"
                  >
                    {['Tất cả', 'Bệnh nhân', 'Bác sĩ', 'Trưởng khoa', 'Admin'].map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2.5">
                  {filteredUsers.map((u) => (
                    <div key={u.id} className="p-4 rounded-xl bg-[#F3EDE0] border border-[#E2DAC7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-bold text-[#123832]">
                          {u.name} {u.isSelf && <span className="text-xs text-[#1E5F54]">(Bạn)</span>}
                        </div>
                        <div className="text-xs text-[#4A5D58]">{u.email}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          aria-label={`Vai trò của ${u.name}`}
                          disabled={u.isSelf}
                          value={u.role}
                          onChange={(e) => {
                            const newRole = e.target.value;
                            setConfirmAction({
                              title: 'Xác nhận đổi vai trò?',
                              message: `Đổi vai trò của ${u.name} từ "${u.role}" sang "${newRole}"?`,
                              confirmLabel: 'Xác nhận đổi',
                              onConfirm: () => {
                                setUsers((prev) => prev.map((item) => (item.id === u.id ? { ...item, role: newRole } : item)));
                                addAuditLog('Quản trị viên', `Đổi vai trò ${u.email} thành ${newRole}`, 'Tài khoản');
                                showToast(`Đã cập nhật vai trò cho ${u.name}`);
                              }
                            });
                          }}
                          className="px-3 py-2 rounded-xl bg-[#FAF6EE] border border-[#DDD3BD] text-xs font-bold text-[#123832] disabled:opacity-50"
                        >
                          {['Bệnh nhân', 'Bác sĩ', 'Trưởng khoa', 'Admin'].map((r) => (
                            <option key={r} value={r}>{r}</option>
                          ))}
                        </select>

                        <button
                          disabled={u.isSelf}
                          onClick={() => {
                            const nextStatus = u.status === 'Hoạt động' ? 'Đang khóa' : 'Hoạt động';
                            setConfirmAction({
                              title: `${nextStatus === 'Đang khóa' ? 'Khóa' : 'Mở khóa'} tài khoản?`,
                              message: `Bạn có chắc muốn chuyển trạng thái tài khoản ${u.email} sang "${nextStatus}"?`,
                              confirmLabel: 'Xác nhận',
                              onConfirm: () => {
                                setUsers((prev) => prev.map((item) => (item.id === u.id ? { ...item, status: nextStatus } : item)));
                                addAuditLog('Quản trị viên', `${nextStatus === 'Đang khóa' ? 'Khóa' : 'Mở khóa'} ${u.email}`, 'Tài khoản');
                                showToast(`Đã chuyển trạng thái ${u.name} sang ${nextStatus}`);
                              }
                            });
                          }}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold disabled:opacity-40 cursor-pointer ${
                            u.status === 'Hoạt động' ? 'bg-[#123832] text-white' : 'bg-[#FEE2E2] text-[#991B1B]'
                          }`}
                        >
                          {u.status}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-4 bg-[#FAF6EE] rounded-2xl p-6 border border-[#E2DAC7] space-y-4 h-fit">
                <h2 className="text-base font-bold text-[#123832]">Tạo tài khoản mới</h2>
                <input
                  aria-label="Họ và tên tài khoản mới"
                  value={newUserForm.name}
                  onChange={(e) => setNewUserForm({ ...newUserForm, name: e.target.value })}
                  placeholder="Họ và tên"
                  className="w-full px-4 py-3 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm outline-none"
                />
                <input
                  aria-label="Email tài khoản mới"
                  value={newUserForm.email}
                  onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                  placeholder="Email đăng nhập"
                  className="w-full px-4 py-3 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm outline-none"
                />
                <select
                  aria-label="Vai trò tài khoản mới"
                  value={newUserForm.role}
                  onChange={(e) => setNewUserForm({ ...newUserForm, role: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm font-semibold"
                >
                  {['Bệnh nhân', 'Bác sĩ', 'Trưởng khoa', 'Admin'].map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
                <button
                  onClick={() => {
                    if (!newUserForm.name.trim() || !newUserForm.email.trim()) return;
                    setUsers((prev) => [
                      { id: `u-${Date.now()}`, name: newUserForm.name.trim(), email: newUserForm.email.trim(), role: newUserForm.role, status: 'Hoạt động' },
                      ...prev
                    ]);
                    addAuditLog('Quản trị viên', `Tạo tài khoản ${newUserForm.email}`, 'Tài khoản');
                    setNewUserForm({ name: '', email: '', role: 'Bệnh nhân' });
                    showToast('Đã tạo tài khoản mới thành công!');
                  }}
                  className="w-full py-3 rounded-xl bg-[#1E5F54] text-white text-sm font-bold cursor-pointer"
                >
                  + Tạo tài khoản
                </button>
              </div>
            </div>
          )}

          {adminTab === 'settings' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 nc-fade-up">
              <div className="bg-[#FAF6EE] rounded-2xl p-6 border border-[#E2DAC7] space-y-4">
                <h2 className="text-base font-bold text-[#123832]">Tham số vận hành hệ thống</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="set-water" className="text-xs font-bold text-[#4A5D58]">Mục tiêu nước (ml)</label>
                    <input
                      id="set-water"
                      type="number"
                      value={sysSettings.waterGoal}
                      onChange={(e) => setSysSettings({ ...sysSettings, waterGoal: Number(e.target.value) })}
                      className="w-full mt-1 px-4 py-2.5 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label htmlFor="set-gluc" className="text-xs font-bold text-[#4A5D58]">Ngưỡng đường huyết (mmol/L)</label>
                    <input
                      id="set-gluc"
                      type="number"
                      step="0.1"
                      value={sysSettings.glucoseThreshold}
                      onChange={(e) => setSysSettings({ ...sysSettings, glucoseThreshold: Number(e.target.value) })}
                      className="w-full mt-1 px-4 py-2.5 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label htmlFor="set-bp" className="text-xs font-bold text-[#4A5D58]">Ngưỡng tâm thu HA (mmHg)</label>
                    <input
                      id="set-bp"
                      type="number"
                      value={sysSettings.bpSysThreshold}
                      onChange={(e) => setSysSettings({ ...sysSettings, bpSysThreshold: Number(e.target.value) })}
                      className="w-full mt-1 px-4 py-2.5 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label htmlFor="set-max" className="text-xs font-bold text-[#4A5D58]">Tải tối đa / bác sĩ (ca)</label>
                    <input
                      id="set-max"
                      type="number"
                      value={sysSettings.maxCasesPerDoctor}
                      onChange={(e) => setSysSettings({ ...sysSettings, maxCasesPerDoctor: Number(e.target.value) })}
                      className="w-full mt-1 px-4 py-2.5 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm font-bold"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-3 text-sm font-semibold text-[#123832] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sysSettings.autoReminder}
                    onChange={(e) => setSysSettings({ ...sysSettings, autoReminder: e.target.checked })}
                    className="w-4 h-4 accent-[#1E5F54]"
                  />
                  Bật nhắc uống nước & đo sinh hiệu tự động
                </label>
                <button
                  onClick={() => {
                    setWaterGoalMl(sysSettings.waterGoal);
                    addAuditLog('Quản trị viên', 'Cập nhật tham số vận hành hệ thống', 'Cấu hình');
                    showToast('Đã lưu & áp dụng cấu hình trên toàn hệ thống!');
                  }}
                  className="px-6 py-2.5 rounded-full bg-[#1E5F54] text-white text-sm font-bold cursor-pointer"
                >
                  Lưu thay đổi
                </button>
              </div>

              <div className="bg-[#FAF6EE] rounded-2xl p-6 border border-[#E2DAC7] space-y-4">
                <h2 className="text-base font-bold text-[#123832]">Danh mục nhóm thực phẩm</h2>
                <div className="flex flex-wrap gap-2">
                  {foodGroups.map((g) => (
                    <span key={g} className="px-3.5 py-1.5 rounded-full bg-[#E8F1EE] text-[#1E5F54] text-xs font-bold">{g}</span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    aria-label="Thêm nhóm thực phẩm mới"
                    value={newFoodGroup}
                    onChange={(e) => setNewFoodGroup(e.target.value)}
                    placeholder="Thêm nhóm thực phẩm mới..."
                    className="flex-1 px-4 py-2.5 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm outline-none"
                  />
                  <button
                    onClick={() => {
                      if (!newFoodGroup.trim()) return;
                      setFoodGroups((prev) => [...prev, newFoodGroup.trim()]);
                      setNewFoodGroup('');
                      showToast('Đã thêm nhóm thực phẩm mới');
                    }}
                    className="px-4 py-2.5 rounded-xl bg-[#123832] text-white text-sm font-bold cursor-pointer"
                  >
                    Thêm
                  </button>
                </div>
              </div>
            </div>
          )}

          {adminTab === 'audit' && (
            <div className="bg-[#FAF6EE] rounded-2xl p-6 border border-[#E2DAC7] space-y-3 nc-fade-up">
              <h2 className="text-base font-bold text-[#123832]">Nhật ký kiểm toán hệ thống</h2>
              {auditLogs.map((log) => (
                <div key={log.id} className="p-4 rounded-xl bg-[#F3EDE0] border border-[#E2DAC7] flex items-center justify-between gap-4 text-sm">
                  <div>
                    <span className="font-bold text-[#123832]">{log.actor}</span>{' '}
                    <span className="text-[#364A45]">— {log.action}</span>
                  </div>
                  <span className="text-xs text-[#4A5D58] font-semibold shrink-0">{log.time}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  // ============================================================================
  // 6. RENDER CHÍNH + MODALS CHUẨN ACCESSIBILITY + DEV SWITCHER THU GỌN
  // ============================================================================
  const formatTimer = (sec) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  return (
    <div style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }} className="antialiased text-[#123832]">
      <style>{`
        @keyframes ncFadeUp { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes ncWaveSlide { 0% { transform: translateX(0); } 100% { transform: translateX(-130px); } }
        @keyframes ncBubbleRise { 0% { transform: translateY(16px); opacity: 0; } 35% { opacity: 0.45; } 100% { transform: translateY(-24px); opacity: 0; } }
        @keyframes ncHeartbeat { 0%, 100% { transform: scale(1); } 16% { transform: scale(1.08); } 32% { transform: scale(1); } 48% { transform: scale(1.05); } }
        @keyframes ncEcgDraw { 0% { stroke-dashoffset: 220; } 100% { stroke-dashoffset: 0; } }
        @keyframes ncHeroZoom { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.05); } }
        .nc-fade-up { animation: ncFadeUp 400ms cubic-bezier(0.22, 1, 0.36, 1) both; }
        .nc-wave-slow { animation: ncWaveSlide 4.6s linear infinite; }
        .nc-wave-fast { animation: ncWaveSlide 3.1s linear infinite reverse; }
        .nc-bubble { animation: ncBubbleRise 3.2s ease-in-out infinite; }
        .nc-bubble-delay { animation: ncBubbleRise 3.8s ease-in-out 1.4s infinite; }
        .nc-heartbeat { transform-origin: center; animation: ncHeartbeat 1.3s ease-in-out infinite; }
        .nc-ecg-line { stroke-dasharray: 220; animation: ncEcgDraw 2.1s linear infinite; }
        .nc-hero-zoom { animation: ncHeroZoom 22s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .nc-fade-up, .nc-wave-slow, .nc-wave-fast, .nc-bubble, .nc-bubble-delay, .nc-heartbeat, .nc-ecg-line, .nc-hero-zoom {
            animation: none !important;
            transition: none !important;
          }
        }
      `}</style>

      <div key={screen} className="nc-fade-up">
        {screen === 'landing' && renderLanding()}
        {screen === 'login' && renderLogin()}
        {screen === 'intake' && renderIntake()}
        {screen === 'patient' && renderPatientApp()}
        {screen === 'doctor' && renderDoctorApp()}
        {screen === 'head' && renderHeadDoctorApp()}
        {screen === 'admin' && renderAdminApp()}
      </div>

      {/* MODAL CÔNG THỨC + ĐỒNG HỒ BẤM GIỜ TỪNG BƯỚC (P0 Accessibility + P1 Timer) */}
      {selectedRecipe && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="recipe-modal-title"
          className="fixed inset-0 z-50 bg-[#0B2420]/65 backdrop-blur-sm p-4 flex items-center justify-center"
          onClick={() => setSelectedRecipe(null)}
        >
          <div
            className="bg-[#FAF6EE] rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-[#E2DAC7]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-52 bg-[#EAE2D0]">
              <SmartImage src={selectedRecipe.image} alt={selectedRecipe.name} className="w-full h-full object-cover" />
              <button
                onClick={() => setSelectedRecipe(null)}
                aria-label="Đóng công thức"
                className="absolute top-4 right-4 w-10 h-10 rounded-full bg-[#FAF6EE] text-[#123832] flex items-center justify-center shadow cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div>
                <h3 id="recipe-modal-title" className="text-xl font-bold text-[#123832]">{selectedRecipe.name}</h3>
                <p className="text-sm text-[#4A5D58] mt-1">{selectedRecipe.shortDesc}</p>
              </div>

              <div className="p-3.5 rounded-xl bg-[#E8F1EE] border border-[#C6DFD7] text-sm text-[#123832]">
                <b className="text-[#1E5F54]">Lời dặn bác sĩ:</b> {selectedRecipe.doctorTip}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DAC7] pb-3">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setRecipeModalTab('ingredients')}
                    className={`px-4 py-2 rounded-full text-sm font-bold cursor-pointer ${
                      recipeModalTab === 'ingredients' ? 'bg-[#123832] text-white' : 'bg-[#F3EDE0] text-[#1E5F54]'
                    }`}
                  >
                    Nguyên liệu ({selectedRecipe.ingredients.length})
                  </button>
                  <button
                    onClick={() => setRecipeModalTab('steps')}
                    className={`px-4 py-2 rounded-full text-sm font-bold cursor-pointer ${
                      recipeModalTab === 'steps' ? 'bg-[#123832] text-white' : 'bg-[#F3EDE0] text-[#1E5F54]'
                    }`}
                  >
                    Cách nấu & Bấm giờ
                  </button>
                </div>

                {recipeModalTab === 'ingredients' && (
                  <div className="flex items-center gap-2 text-sm font-bold bg-[#F3EDE0] px-3 py-1 rounded-full">
                    <button
                      aria-label="Giảm khẩu phần"
                      onClick={() => setRecipeServings((s) => Math.max(1, s - 1))}
                      className="w-7 h-7 rounded-full bg-[#FAF6EE] flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span>{recipeServings} phần</span>
                    <button
                      aria-label="Tăng khẩu phần"
                      onClick={() => setRecipeServings((s) => Math.min(4, s + 1))}
                      className="w-7 h-7 rounded-full bg-[#FAF6EE] flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {recipeModalTab === 'ingredients' ? (
                <div className="space-y-2">
                  {selectedRecipe.ingredients.map((ing, i) => {
                    const key = `${selectedRecipe.id}-${i}`;
                    const checked = !!checkedIngredients[key];
                    return (
                      <button
                        key={key}
                        onClick={() => setCheckedIngredients((prev) => ({ ...prev, [key]: !checked }))}
                        className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#F3EDE0] text-left cursor-pointer"
                      >
                        <div>
                          <div className={`text-sm font-semibold ${checked ? 'line-through text-[#6A7D78]' : 'text-[#123832]'}`}>
                            {checked ? '✓ ' : '○ '}{ing.name}
                          </div>
                          {ing.note && <div className="text-xs text-[#4A5D58]">{ing.note}</div>}
                        </div>
                        <b className="text-sm text-[#1E5F54]">{ing.amount * recipeServings} {ing.unit}</b>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Đồng hồ bấm giờ nấu ăn hoạt động thật (P1) */}
                  <div className="p-4 rounded-2xl bg-[#123832] text-[#FAF6EE] flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs text-[#A7DFCE] font-semibold">
                        Đồng hồ bước {activeGuideStep + 1}/{selectedRecipe.steps.length}
                      </div>
                      <div className="text-2xl font-extrabold tabular-nums mt-0.5">{formatTimer(stepTimerSec)}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setStepTimerRunning((r) => !r)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FAF6EE] text-[#123832] text-xs font-bold cursor-pointer"
                      >
                        {stepTimerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        <span>{stepTimerRunning ? 'Tạm dừng' : 'Bắt đầu'}</span>
                      </button>
                      <button
                        aria-label="Đặt lại đồng hồ"
                        onClick={() => {
                          setStepTimerRunning(false);
                          const dur = selectedRecipe.steps[activeGuideStep]?.durationMin || 5;
                          setStepTimerSec(dur * 60);
                        }}
                        className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {selectedRecipe.steps.map((st, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setActiveGuideStep(idx);
                        setStepTimerRunning(false);
                        setStepTimerSec((st.durationMin || 5) * 60);
                      }}
                      className={`w-full text-left p-4 rounded-xl border space-y-1.5 transition cursor-pointer ${
                        activeGuideStep === idx ? 'bg-[#E8F1EE] border-[#1E5F54]' : 'bg-[#F3EDE0] border-[#E2DAC7]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-[#123832]">Bước {idx + 1}: {st.title}</span>
                        <span className="text-xs font-bold text-[#1E5F54]">{st.durationMin} phút</span>
                      </div>
                      <p className="text-sm text-[#364A45] leading-relaxed">{st.detail}</p>
                    </button>
                  ))}
                </div>
              )}

              {/* Chỉ hiển thị nút đánh dấu đã ăn khi bệnh nhân đang đăng nhập */}
              {screen === 'patient' && (
                <button
                  onClick={() => handleToggleEaten(selectedRecipe.id)}
                  className={`w-full py-3.5 rounded-xl text-sm font-bold transition cursor-pointer ${
                    eatenIds.includes(selectedRecipe.id)
                      ? 'bg-[#E6F4EE] text-[#14533C] border border-[#B7DFCE]'
                      : 'bg-[#1E5F54] text-[#FAF6EE]'
                  }`}
                >
                  {eatenIds.includes(selectedRecipe.id) ? '✓ Đã ăn hôm nay (Bấm để bỏ đánh dấu)' : 'Đánh dấu đã ăn hôm nay'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL CHI TIẾT 4 THIẾT BỊ SINH HIỆU + BIỂU ĐỒ XU HƯỚNG + VALIDATION */}
      {activeVitalModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="vital-modal-title"
          className="fixed inset-0 z-50 bg-[#0B2420]/65 backdrop-blur-sm p-4 flex items-center justify-center"
          onClick={() => setActiveVitalModal(null)}
        >
          <div
            className="bg-[#FAF6EE] rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl border border-[#E2DAC7]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 id="vital-modal-title" className="text-lg font-bold text-[#123832]">
                {activeVitalModal === 'weight'
                  ? 'Cân nặng & Lịch sử'
                  : activeVitalModal === 'bp'
                  ? 'Huyết áp & Lịch sử'
                  : activeVitalModal === 'glucose'
                  ? 'Đường huyết & Lịch sử'
                  : 'Nhịp tim & Lịch sử'}
              </h3>
              <button
                onClick={() => setActiveVitalModal(null)}
                aria-label="Đóng cửa sổ sinh hiệu"
                className="w-9 h-9 rounded-full bg-[#F3EDE0] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {vitalError && (
              <div role="alert" className="p-3 rounded-xl bg-[#FEE2E2] border border-[#FCA5A5] text-sm font-semibold text-[#991B1B]">
                {vitalError}
              </div>
            )}

            <div className="space-y-3">
              {activeVitalModal === 'weight' && (
                <input
                  type="number"
                  step="0.1"
                  aria-label="Cân nặng mới (kg)"
                  value={vitalInputWeight}
                  onChange={(e) => setVitalInputWeight(e.target.value)}
                  placeholder={`Ví dụ: ${latestWeight.value} kg (25–200)`}
                  className="w-full px-4 py-3 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm font-semibold"
                />
              )}
              {activeVitalModal === 'bp' && (
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    aria-label="Tâm thu"
                    value={vitalInputSys}
                    onChange={(e) => setVitalInputSys(e.target.value)}
                    placeholder="Tâm thu (vd: 118)"
                    className="px-4 py-3 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm font-semibold"
                  />
                  <input
                    type="number"
                    aria-label="Tâm trương"
                    value={vitalInputDia}
                    onChange={(e) => setVitalInputDia(e.target.value)}
                    placeholder="Tâm trương (vd: 76)"
                    className="px-4 py-3 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm font-semibold"
                  />
                </div>
              )}
              {activeVitalModal === 'glucose' && (
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    step="0.1"
                    aria-label="Đường huyết (mmol/L)"
                    value={vitalInputGlucose}
                    onChange={(e) => setVitalInputGlucose(e.target.value)}
                    placeholder="mmol/L (vd: 5.4)"
                    className="px-4 py-3 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm font-semibold"
                  />
                  <select
                    aria-label="Thời điểm đo"
                    value={vitalInputGlucoseCtx}
                    onChange={(e) => setVitalInputGlucoseCtx(e.target.value)}
                    className="px-4 py-3 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm font-semibold"
                  >
                    <option value="Lúc đói">Lúc đói</option>
                    <option value="Sau ăn 2h">Sau ăn 2h</option>
                  </select>
                </div>
              )}
              {activeVitalModal === 'hr' && (
                <input
                  type="number"
                  aria-label="Nhịp tim (bpm)"
                  value={vitalInputHr}
                  onChange={(e) => setVitalInputHr(e.target.value)}
                  placeholder="Nhịp tim bpm (vd: 72)"
                  className="w-full px-4 py-3 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm font-semibold"
                />
              )}

              <button
                onClick={() => handleSaveVital(activeVitalModal)}
                className="w-full py-3 rounded-xl bg-[#1E5F54] text-[#FAF6EE] text-sm font-bold cursor-pointer"
              >
                Lưu chỉ số mới
              </button>
            </div>

            {/* Biểu đồ xu hướng nhỏ (P2) */}
            {activeVitalModal === 'weight' && <MiniTrendSparkline values={weightHistory.map((x) => x.value)} unit=" kg" />}
            {activeVitalModal === 'bp' && <MiniTrendSparkline values={bpHistory.map((x) => x.sys)} unit=" mmHg" />}
            {activeVitalModal === 'glucose' && <MiniTrendSparkline values={glucoseHistory.map((x) => x.value)} unit=" mmol/L" />}
            {activeVitalModal === 'hr' && <MiniTrendSparkline values={hrHistory.map((x) => x.value)} unit=" bpm" />}

            <div className="space-y-2 pt-2 border-t border-[#E2DAC7]">
              <div className="text-sm font-bold text-[#123832]">Lịch sử các lần đo</div>
              {activeVitalModal === 'weight' &&
                weightHistory.map((item, i) => (
                  <div key={i} className="flex justify-between text-sm py-2 border-b border-[#EFE8D8]">
                    <span className="text-[#4A5D58]">{item.date} • {item.note}</span>
                    <b>{item.value} kg</b>
                  </div>
                ))}
              {activeVitalModal === 'bp' &&
                bpHistory.map((item, i) => (
                  <div key={i} className="flex justify-between text-sm py-2 border-b border-[#EFE8D8]">
                    <span className="text-[#4A5D58]">{item.date} • {item.note}</span>
                    <b>{item.sys}/{item.dia} mmHg</b>
                  </div>
                ))}
              {activeVitalModal === 'glucose' &&
                glucoseHistory.map((item, i) => (
                  <div key={i} className="flex justify-between text-sm py-2 border-b border-[#EFE8D8]">
                    <span className="text-[#4A5D58]">{item.date} • {item.context}</span>
                    <b>{item.value} mmol/L</b>
                  </div>
                ))}
              {activeVitalModal === 'hr' &&
                hrHistory.map((item, i) => (
                  <div key={i} className="flex justify-between text-sm py-2 border-b border-[#EFE8D8]">
                    <span className="text-[#4A5D58]">{item.date} • {item.note}</span>
                    <b>{item.value} bpm</b>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL BÁC SĨ ĐỀ XUẤT MÓN MỚI */}
      {showProposeModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="propose-modal-title"
          className="fixed inset-0 z-50 bg-[#0B2420]/65 backdrop-blur-sm p-4 flex items-center justify-center"
          onClick={() => setShowProposeModal(false)}
        >
          <div
            className="bg-[#FAF6EE] rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#E2DAC7]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 id="propose-modal-title" className="text-base font-bold text-[#123832]">Đề xuất món ăn mới</h3>
              <button onClick={() => setShowProposeModal(false)} aria-label="Đóng" className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              aria-label="Tên món ăn đề xuất"
              value={proposeForm.name}
              onChange={(e) => setProposeForm({ ...proposeForm, name: e.target.value })}
              placeholder="Tên món ăn đề xuất"
              className="w-full px-4 py-3 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm outline-none"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                aria-label="Bữa ăn"
                value={proposeForm.mealSlot}
                onChange={(e) => setProposeForm({ ...proposeForm, mealSlot: e.target.value })}
                className="px-3 py-2.5 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm font-semibold"
              >
                {['Bữa sáng', 'Bữa trưa', 'Bữa tối', 'Bữa phụ'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <input
                type="number"
                aria-label="Năng lượng Kcal"
                value={proposeForm.kcal}
                onChange={(e) => setProposeForm({ ...proposeForm, kcal: Number(e.target.value) })}
                placeholder="Kcal"
                className="px-3 py-2.5 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm font-semibold"
              />
            </div>
            <textarea
              aria-label="Ghi chú chế biến"
              rows={3}
              value={proposeForm.doctorTip}
              onChange={(e) => setProposeForm({ ...proposeForm, doctorTip: e.target.value })}
              placeholder="Ghi chú chế biến chuẩn sức khỏe..."
              className="w-full px-4 py-3 rounded-xl bg-[#F3EDE0] border border-[#DDD3BD] text-sm outline-none"
            />
            <button
              onClick={() => {
                if (!proposeForm.name.trim()) return;
                setProposedFoods((prev) => [
                  {
                    id: `pf-${Date.now()}`,
                    name: proposeForm.name.trim(),
                    mealSlot: proposeForm.mealSlot,
                    kcal: proposeForm.kcal,
                    protein: 24,
                    carbs: 32,
                    fat: 10,
                    timeMin: 15,
                    difficulty: 'Dễ',
                    proposedBy: 'BS. Trần Minh Khôi',
                    shortDesc: proposeForm.doctorTip || 'Công thức đề xuất bởi bác sĩ chuyên khoa.',
                    doctorTip: proposeForm.doctorTip || 'Chế biến ít dầu muối.',
                    image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=700&q=80',
                    ingredients: [{ name: 'Nguyên liệu chính', amount: 150, unit: 'g', note: 'Tươi sạch' }],
                    steps: [{ title: 'Chế biến theo hướng dẫn bác sĩ', detail: proposeForm.doctorTip || 'Hấp hoặc áp chảo ít dầu.', durationMin: 15 }]
                  },
                  ...prev
                ]);
                setProposeForm({ name: '', mealSlot: 'Bữa trưa', kcal: 390, doctorTip: '' });
                setShowProposeModal(false);
                showToast('Đã gửi đề xuất món mới lên Trưởng khoa!');
              }}
              className="w-full py-3 rounded-xl bg-[#1E5F54] text-white text-sm font-bold cursor-pointer"
            >
              Gửi Trưởng khoa duyệt
            </button>
          </div>
        </div>
      )}

      {/* MODAL XÁC NHẬN HÀNH ĐỘNG NGUY HIỂM (P1) */}
      {confirmAction && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-modal-title"
          className="fixed inset-0 z-50 bg-[#0B2420]/65 backdrop-blur-sm p-4 flex items-center justify-center"
          onClick={() => setConfirmAction(null)}
        >
          <div
            className="bg-[#FAF6EE] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#E2DAC7]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="confirm-modal-title" className="text-lg font-bold text-[#123832]">{confirmAction.title}</h3>
            <p className="text-sm text-[#4A5D58]">{confirmAction.message}</p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2.5 rounded-xl bg-[#F3EDE0] text-[#123832] text-sm font-bold cursor-pointer"
              >
                Hủy
              </button>
              <button
                onClick={() => {
                  confirmAction.onConfirm();
                  setConfirmAction(null);
                }}
                className="px-4 py-2.5 rounded-xl bg-[#DC2626] text-white text-sm font-bold cursor-pointer"
              >
                {confirmAction.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOAST THÔNG BÁO CHUẨN ARIA-LIVE (P0) */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-5 right-5 z-50 px-5 py-3 rounded-2xl bg-[#123832] text-[#FAF6EE] text-sm font-semibold shadow-xl flex items-center gap-2.5"
        >
          <span className="w-2.5 h-2.5 rounded-full bg-[#4ADE80]" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* THANH CHUYỂN NHANH THU GỌN SAU NÚT "DEV" ĐỂ KHÔNG ĐÈ THANH ĐIỀU HƯỚNG DI ĐỘNG (P2) */}
      <div className="fixed bottom-16 md:bottom-4 left-4 z-40">
        {devMenuOpen ? (
          <div className="inline-flex flex-wrap items-center gap-1 p-1.5 rounded-2xl bg-[#123832] shadow-2xl border border-white/15 max-w-[90vw]">
            {[
              { id: 'landing', label: 'Trang chủ' },
              { id: 'login', label: 'Đăng nhập' },
              { id: 'intake', label: 'Đăng ký' },
              { id: 'patient', label: 'Bệnh nhân' },
              { id: 'doctor', label: 'Bác sĩ' },
              { id: 'head', label: 'Trưởng khoa' },
              { id: 'admin', label: 'Admin' }
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setScreen(item.id);
                  setDevMenuOpen(false);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  screen === item.id ? 'bg-[#1E5F54] text-white' : 'text-[#D5EFE6] hover:bg-white/10'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              onClick={() => setDevMenuOpen(false)}
              aria-label="Thu gọn thanh chuyển màn hình"
              className="px-2 py-1.5 text-xs font-bold text-[#A7DFCE] hover:text-white cursor-pointer"
            >
              ✕
            </button>
          </div>
        ) : (
          <button
            onClick={() => setDevMenuOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#123832] text-[#FAF6EE] text-xs font-bold shadow-xl border border-white/15 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Dev • Đổi màn hình</span>
          </button>
        )}
      </div>
    </div>
  );
}