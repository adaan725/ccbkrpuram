import { Link } from "@tanstack/react-router";
import { institutionalSections, sectionNames } from "@/lib/institutional-sections";

export function InstitutionalNav() {
  return (
    <nav aria-label="Cambridge College sections" className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-wrap gap-x-5 gap-y-2 px-5 py-3 text-xs font-medium sm:text-sm">
        {sectionNames.map((section) => (
          <Link key={section} to={`/${section}`} className="text-muted-foreground hover:text-primary"
            activeProps={{ className: "font-semibold text-primary" }}>
            {institutionalSections[section].title}
          </Link>
        ))}
      </div>
    </nav>
  );
}
