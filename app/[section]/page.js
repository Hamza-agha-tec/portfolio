import { notFound } from 'next/navigation';
import CityShell from '@/components/CityShell';
import ClassicView from '@/components/ClassicView';
import { DISTRICTS, DISTRICT_IDS, byId } from '@/content/districts';

export function generateStaticParams() {
  return DISTRICT_IDS.map((section) => ({ section }));
}

export function generateMetadata({ params }) {
  const d = byId(params.section);
  if (!d) return {};
  return { title: d.title + ' — Hamza', description: d.place };
}

export default function SectionPage({ params }) {
  if (!DISTRICT_IDS.includes(params.section)) notFound();
  return (
    <CityShell section={params.section}>
      <ClassicView />
    </CityShell>
  );
}
