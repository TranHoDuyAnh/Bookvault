'use client';

import React from 'react';
import { useUser } from '@/hooks/useUser';
import { TodayHeader } from '@/components/today/TodayHeader';
import { TodayTasks } from '@/components/today/TodayTasks';
import { TodayHabits } from '@/components/today/TodayHabits';
import { TodayReading } from '@/components/today/TodayReading';
import { TodayUpcoming } from '@/components/today/TodayUpcoming';
import { TodayWorkout } from '@/components/today/TodayWorkout';

export default function TodayPage() {
  const { user, profile } = useUser();
  const displayName = profile?.display_name || user?.email?.split('@')[0] || 'bạn';

  return (
    <div className="space-y-6">
      <TodayHeader displayName={displayName} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
        <div className="space-y-4 lg:col-span-7">
          <TodayTasks />
          <TodayWorkout />
          <TodayHabits />
        </div>
        <div className="space-y-4 lg:col-span-5">
          <TodayReading />
          <TodayUpcoming />
        </div>
      </div>
    </div>
  );
}
