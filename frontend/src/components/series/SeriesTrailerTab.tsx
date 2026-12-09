import React from 'react';

import TrailerPlayer from '@/src/components/shared/TrailerPlayer';

interface SeriesTrailerTabProps {
  tmdbId: number;
}

export default function SeriesTrailerTab({
  tmdbId,
}: SeriesTrailerTabProps): React.JSX.Element {
  return <TrailerPlayer mediaType="series" tmdbId={tmdbId} />;
}
