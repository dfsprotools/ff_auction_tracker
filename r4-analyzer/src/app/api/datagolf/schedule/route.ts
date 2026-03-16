import { NextRequest, NextResponse } from 'next/server';
import { getSchedule } from '@/lib/datagolf';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const season = searchParams.get('season') || '2025';

  try {
    const data = await getSchedule('pga', season);
    return NextResponse.json(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
