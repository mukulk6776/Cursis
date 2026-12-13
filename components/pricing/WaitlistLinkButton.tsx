'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { buildWaitlistHref, readLocalWaitlistJoined } from '@/lib/waitlist-client';

interface WaitlistLinkButtonProps {
  className?: string;
  from?: string;
  label?: string;
}

export default function WaitlistLinkButton({
  className = 'btn btn-secondary btn-lg',
  from = 'homepage_hero',
  label = 'Join free waitlist',
}: WaitlistLinkButtonProps) {
  const [href, setHref] = useState('/waitlist');
  const [reserved, setReserved] = useState(false);

  useEffect(() => {
    const localJoined = readLocalWaitlistJoined();
    const isReserved = Boolean(localJoined);
    setReserved(isReserved);
    setHref(
      buildWaitlistHref({
        from,
        alreadyReserved: isReserved,
        position: localJoined?.position,
      })
    );
  }, [from]);

  return (
    <Link prefetch={false} href={href} className={className}>
      {reserved ? 'Waitlist spot reserved' : label} <ArrowRight size={17} aria-hidden="true" />
    </Link>
  );
}
