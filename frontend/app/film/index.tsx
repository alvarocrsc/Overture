import React from 'react';
import { LoggedTitlesScreen } from '@/src/components/library/LoggedTitlesScreen';

export default function FilmsLibraryScreen(): React.JSX.Element {
  return <LoggedTitlesScreen mediaType="film" />;
}
