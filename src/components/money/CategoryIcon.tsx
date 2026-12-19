import {
  Apple, Bike, BookOpen, Briefcase, Bus, Camera, Car, Clapperboard, Coffee, CreditCard, Dumbbell,
  Fuel, Gamepad2, Gift, GraduationCap, Heart, House, Laptop, Lightbulb, Music, Package, PawPrint,
  Phone, Pill, Plane, Repeat, Shirt, ShoppingBag, ShoppingCart, Sparkles, Tag, TrainFront, Umbrella,
  Utensils, Wallet, Wifi,
} from 'lucide-react';
import { moneyIconInk } from '@/lib/money';
import { cn } from '@/lib/utils';

export const MONEY_ICONS = [
  ['utensils', 'Ăn uống', Utensils], ['coffee', 'Cà phê', Coffee], ['cart', 'Siêu thị', ShoppingCart],
  ['apple', 'Thực phẩm', Apple], ['car', 'Ô tô', Car], ['bike', 'Xe đạp', Bike],
  ['bus', 'Xe buýt', Bus], ['train', 'Tàu', TrainFront], ['fuel', 'Xăng xe', Fuel],
  ['home', 'Nhà', House], ['bulb', 'Điện', Lightbulb], ['wifi', 'Internet', Wifi],
  ['phone', 'Điện thoại', Phone], ['shopping', 'Túi mua sắm', ShoppingBag], ['shirt', 'Quần áo', Shirt],
  ['sparkles', 'Chăm sóc cá nhân', Sparkles], ['pill', 'Thuốc', Pill], ['heart', 'Trái tim', Heart],
  ['dumbbell', 'Tập luyện', Dumbbell], ['paw', 'Thú cưng', PawPrint], ['book', 'Sách', BookOpen],
  ['graduation', 'Học tập', GraduationCap], ['film', 'Phim', Clapperboard], ['music', 'Âm nhạc', Music],
  ['game', 'Trò chơi', Gamepad2], ['camera', 'Máy ảnh', Camera], ['plane', 'Du lịch', Plane],
  ['laptop', 'Máy tính', Laptop], ['briefcase', 'Công việc', Briefcase], ['wallet', 'Ví tiền', Wallet],
  ['card', 'Thẻ', CreditCard], ['repeat', 'Đăng ký', Repeat], ['gift', 'Quà tặng', Gift],
  ['package', 'Gói hàng', Package], ['umbrella', 'Ô dù', Umbrella], ['tag', 'Nhãn', Tag],
] as const;

export function CategoryIcon({ icon, color, className }: { icon?: string; color?: string; className?: string }) {
  const Icon = MONEY_ICONS.find(([id]) => id === icon)?.[2] ?? Tag;
  const fill = color && /^#[a-f\d]{6}$/i.test(color) ? color : '#8796aa';
  return (
    <span aria-hidden="true" className={cn('grid size-9 shrink-0 place-items-center rounded-xl', className)}
      style={{ backgroundColor: fill, color: moneyIconInk(fill) }}>
      <Icon className="size-[18px]" />
    </span>
  );
}
