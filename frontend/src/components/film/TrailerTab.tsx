import React from 'react';

import TrailerPlayer from '@/src/components/shared/TrailerPlayer';

interface TrailerTabProps {
  tmdbId: number;
}

export default function TrailerTab({ tmdbId }: TrailerTabProps): React.JSX.Element {
  return <TrailerPlayer mediaType="film" tmdbId={tmdbId} />;
}
