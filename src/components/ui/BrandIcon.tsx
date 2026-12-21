import Image from 'next/image';
import { APP_MARK } from '@/config/brand';

export function BrandIcon({ size }: { size: number }) {
  return <Image src={APP_MARK} alt="" aria-hidden="true" unoptimized width={size} height={size} className="shrink-0" />;
}
