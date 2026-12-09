import { BarChart3, BookOpen, Bot, CalendarCheck, FileQuestion, Gamepad2, LayoutDashboard, NotebookPen, Settings, Timer, Trophy, Users } from 'lucide-react';

export const NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/plan', label: 'My Study Plan', icon: CalendarCheck },
  { href: '/subjects', label: 'Subjects', icon: BookOpen },
  { href: '/practice', label: 'PYQ Practice', icon: FileQuestion },
  { href: '/mock-tests', label: 'Mock Tests', icon: Timer },
  { href: '/analytics', label: 'Performance Analytics', icon: BarChart3 },
  { href: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { href: '/activities', label: 'Learning Activities', icon: Gamepad2 },
  { href: '/tutor', label: 'AI Tutor', icon: Bot },
  { href: '/groups', label: 'Study Groups', icon: Users },
  { href: '/notes', label: 'Notes & Bookmarks', icon: NotebookPen },
  { href: '/settings', label: 'Profile & Settings', icon: Settings },
] as const;

export const MOBILE_PRIMARY = ['/dashboard', '/plan', '/practice', '/mock-tests'];
