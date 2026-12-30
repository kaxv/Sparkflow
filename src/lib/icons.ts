import type { ComponentType } from 'react';
import {
  Webhook, Download, Video, Blocks, Clock, Play, Globe, GitBranch, Split,
  Filter, Layers, Combine, Braces, Timer, Send, MessageSquare, Film, Image,
  Music, FileText, Share2, Instagram, Bookmark, MessageCircle, Hash, Mail,
  Sparkles, Table, BookOpen, Zap, Database, Code, Bell, Folder, Settings,
  Youtube, Facebook, Linkedin, Twitter, PhoneCall, Rss, Cloud, Pencil,
  Trash2, HardDrive, FileSpreadsheet, Camera, Radio, AtSign, Bot, Repeat,
  Megaphone, Newspaper, Calculator, CalendarClock, Wand2, ShieldAlert,
  Forward, BarChart3, Pin, QrCode, Link2, Key, Cpu, CopyCheck, Ban, Merge,
  TrendingUp, MessageSquarePlus, Eye, FileJson, CheckCircle2, Unlink2,
} from 'lucide-react';

export const MODULE_ICONS: Record<string, ComponentType<{ className?: string }>> = {
  Webhook, Download, Video, Blocks, Clock, Play, Globe, GitBranch, Split,
  Filter, Layers, Combine, Braces, Timer, Send, MessageSquare, Film, Image,
  Music, FileText, Share2, Instagram, Bookmark, MessageCircle, Hash, Mail,
  Sparkles, Table, BookOpen, Zap, Database, Code, Bell, Folder, Settings,
  Youtube, Facebook, Linkedin, Twitter, PhoneCall, Rss, Cloud, Pencil,
  Trash2, HardDrive, FileSpreadsheet, Camera, Radio, AtSign, Bot, Repeat,
  Megaphone, Newspaper, Calculator, CalendarClock, Wand2, ShieldAlert,
  Forward, BarChart3, Pin, QrCode, Link2, Key, Cpu, CopyCheck, Ban, Merge,
  TrendingUp, MessageSquarePlus, Eye, FileJson, CheckCircle2, Unlink2,
};

export const ICON_NAMES = Object.keys(MODULE_ICONS);

export function getModuleIcon(name?: string | null): ComponentType<{ className?: string }> {
  if (!name) return Blocks;
  return MODULE_ICONS[name] ?? Blocks;
}
