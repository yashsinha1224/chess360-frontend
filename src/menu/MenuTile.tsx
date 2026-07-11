'use client';
import Link from 'next/link';

export function MenuTile({
  href,
  glyph,
  title,
  description,
}: {
  href: string;
  glyph: string;
  title: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className="group flex flex-col items-center gap-3 rounded-2xl border border-[rgba(238,238,210,0.13)] bg-[#32362c] px-6 py-8 text-center transition-colors hover:border-[rgba(118,150,86,0.5)] hover:bg-[#3a3f31]"
    >
      <span className="text-[46px] leading-none text-[#eeeed2] transition-transform duration-150 group-hover:scale-105">
        {glyph}
      </span>
      <span className="text-base font-semibold tracking-wide text-[#eeeed2]">{title}</span>
      <span className="text-[13px] leading-relaxed text-[#7a8074]">{description}</span>
    </Link>
  );
}
