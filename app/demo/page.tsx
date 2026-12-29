import KingdomApp from '@/components/KingdomApp';

export const metadata = {
  title: 'Mode Demo — Kerajaan Habit',
  description:
    'Jelajahi peta pixel art hidup Kerajaan Habit, siklus siang-malam, perisai Gencatan, dan 4 penasihat Dewan Kerajaan.',
};

export default function DemoPage() {
  return <KingdomApp mode="demo" />;
}
