interface AuthHeaderProps {
  title: string;
  subtitle: string;
}

export function AuthHeader({ title, subtitle }: AuthHeaderProps) {
  return (
    <div className="space-y-1">
      <h1 className="font-heading text-xl font-bold tracking-tight text-[#101D35] sm:text-2xl">
        {title}
      </h1>
      <p className="text-xs leading-relaxed text-[#64748B] sm:text-sm">{subtitle}</p>
    </div>
  );
}
