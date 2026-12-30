import { BookOpen, ExternalLink, Images, Play, Search, FunnelX } from 'lucide';
import { icon } from '../icons.js';
import '../icons.css';

// The gallery, preview and Compendium share a masthead and search controls.
export function browseIcons() {
  document.querySelector('nav a[href="./gallery.html"]')?.prepend(icon(Images));
  document.querySelector('nav a[href="./compendium"]')?.prepend(icon(BookOpen));
  document.querySelector('header .repo')?.append(' ', icon(ExternalLink, 13));
  document.querySelector('.play').prepend(icon(Play, 15));
  document.querySelector('.filters label')?.prepend(icon(Search, 18));
  document.querySelector('#clear')?.prepend(icon(FunnelX));
}
