import CityShell from '@/components/CityShell';
import ClassicView from '@/components/ClassicView';

export default function City() {
  return (
    <CityShell section={null} startInCity>
      <ClassicView />
    </CityShell>
  );
}
