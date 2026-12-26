import ClassicView from '@/components/ClassicView';

export default function Classic() {
  return (
    <div className="classic-mode">
      <header id="topbar">
        <a href="/">Back to intro</a>
        <a href="/city">Walk the city</a>
      </header>
      <ClassicView />
    </div>
  );
}
