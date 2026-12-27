import Introduction from '@/components/Introduction';
import Fallback from '@/components/Fallback';
import { SECTION_IDS, byId } from '@/content/sections';

export const dynamicParams = false;

export function generateStaticParams() {
  return SECTION_IDS.map((section) => ({ section }));
}

export function generateMetadata({ params }) {
  const { title, description } = byId(params.section);
  return { title: title + ' — Hamza', description };
}

// A direct link opens the introduction at the matching chapter.
export default function SectionPage({ params }) {
  return (
    <Introduction section={params.section}>
      <Fallback />
    </Introduction>
  );
}
