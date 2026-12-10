import { useState } from 'react';
import { BookOpen, CreditCard, Headphones, Package, Smartphone, Wallet } from 'lucide-react';

interface ItemImageProps {
  src: string | null;
  alt: string;
  category: string;
  className?: string;
}

function getCategoryIcon(category: string) {
  switch (category) {
    case 'Phone':
      return Smartphone;
    case 'Wallet':
      return Wallet;
    case 'ID Card':
      return CreditCard;
    case 'Books':
      return BookOpen;
    case 'Electronics':
      return Headphones;
    default:
      return Package;
  }
}

export function ItemImage({ src, alt, category, className = 'w-full h-48' }: ItemImageProps) {
  const [errored, setErrored] = useState(false);
  const Icon = getCategoryIcon(category);

  if (!src || errored) {
    return (
      <div
        className={`${className} flex flex-col items-center justify-center bg-gradient-to-br from-indigo-50 via-slate-50 to-amber-50 border-b border-slate-200 text-indigo-900/70 select-none px-4 text-center`}
      >
        <Icon className="w-8 h-8 mb-2 text-indigo-700/80" strokeWidth={1.6} />
        <span className="text-xs font-medium text-slate-600">{category}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={`${className} object-cover bg-slate-100`}
    />
  );
}
