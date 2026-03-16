import { NextResponse } from 'next/server';
import { query, isDBConfigured } from '@/lib/db';
import { RowDataPacket } from 'mysql2/promise';

export async function GET() {
  if (!isDBConfigured()) {
    return NextResponse.json([]);
  }

  try {
    const rows = await query<RowDataPacket[]>(
      'SELECT * FROM slates ORDER BY date DESC'
    );
    return NextResponse.json(rows);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
