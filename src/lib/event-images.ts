import soloSinging from '@/assets/events/solo-singing.jpg';
import groupSinging from '@/assets/events/group-singing.jpg';
import soloDance from '@/assets/events/solo-dance.jpg';
import groupDance from '@/assets/events/group-dance.jpg';
import fashionShow from '@/assets/events/fashion-show.jpg';
import instruments from '@/assets/events/instruments-playing.jpg';
import facePainting from '@/assets/events/face-painting.jpg';
import nailArt from '@/assets/events/nail-art.jpg';
import quiz from '@/assets/events/quiz.jpg';
import reelMaking from '@/assets/events/reel-making.jpg';
import gaming from '@/assets/events/online-gaming.jpg';
import cricket from '@/assets/events/cricket.jpg';
import volleyball from '@/assets/events/volleyball.jpg';
import football from '@/assets/events/football.jpg';
import chess from '@/assets/events/chess.jpg';
import badminton from '@/assets/events/badminton.jpg';
import tugOfWar from '@/assets/events/tug-of-war.jpg';

const eventImages: Record<string, string> = {
  'solo-singing': soloSinging,
  'group-singing': groupSinging,
  'solo-dance': soloDance,
  'group-dance': groupDance,
  'fashion-show': fashionShow,
  'instruments-playing': instruments,
  'face-painting': facePainting,
  'nail-art': nailArt,
  quiz,
  'reel-making': reelMaking,
  'online-gaming': gaming,
  cricket,
  volleyball,
  football,
  chess,
  badminton,
  'tug-of-war': tugOfWar,
};

export function getEventImage(slug: string): string | undefined {
  return eventImages[slug];
}