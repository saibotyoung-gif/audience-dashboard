import { NextRequest, NextResponse } from 'next/server';

// In-memory storage (for demo - use Vercel KV or database in production)
let storedData: any = null;

export async function POST(request: NextRequest) {
  try {
    const data = await request.json();
    
    // Add timestamp
    data.lastUpdated = new Date().toISOString();
    
    // Store the data
    storedData = data;
    
    return NextResponse.json({ 
      success: true, 
      message: 'Data updated successfully',
      timestamp: data.lastUpdated 
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to process data' },
      { status: 400 }
    );
  }
}

export async function GET() {
  if (!storedData) {
    return NextResponse.json(
      { error: 'No data available yet' },
      { status: 404 }
    );
  }
  
  return NextResponse.json(storedData);
}
