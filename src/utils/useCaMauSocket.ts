import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import type {
  AppSnapshot,
  Coordinates,
  Landmark,
  ServiceType,
  TripStatus,
} from '../shared/types';

export interface CreateTripInput {
  passengerId: string;
  passengerName: string;
  passengerPhone: string;
  pickup: Landmark;
  dropoff: Landmark;
  serviceType?: ServiceType;
  scheduledAt?: string;
}

export function useCaMauSocket() {
  const socketRef = useRef<Socket | null>(null);
  const [snapshot, setSnapshot] = useState<AppSnapshot | null>(null);
  const [connected, setConnected] = useState(true);

  useEffect(() => {
    let mounted = true;
    const graceTimer = setTimeout(() => {
      if (mounted && !socketRef.current?.connected) {
        setConnected(false);
      }
    }, 1500);

    fetch('/api/state')
      .then((res) => res.json())
      .then((data: AppSnapshot) => {
        if (mounted) setSnapshot(data);
      })
      .catch(() => {});

    const socket = io({
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 800,
      reconnectionDelayMax: 4000,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      if (mounted) setConnected(true);
      socket.emit('state:request');
    });

    socket.on('disconnect', () => {
      if (mounted) setConnected(false);
    });

    socket.on('state:sync', (data: AppSnapshot) => {
      if (mounted) setSnapshot(data);
    });

    return () => {
      mounted = false;
      clearTimeout(graceTimer);
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  const refreshState = async () => {
    const res = await fetch('/api/state');
    if (res.ok) {
      const data: AppSnapshot = await res.json();
      setSnapshot(data);
    }
  };

  const createTrip = (payload: CreateTripInput) => {
    return new Promise<{ ok: boolean; tripId?: string; error?: string }>((resolve) => {
      socketRef.current?.emit(
        'trip:create',
        payload,
        (res: { ok: boolean; tripId?: string; error?: string }) => {
          resolve(res);
        }
      );
    });
  };

  const sendTripMessage = (
    tripId: string,
    senderRole: 'PASSENGER' | 'DRIVER',
    senderName: string,
    text: string
  ) => {
    return new Promise<{ ok: boolean; error?: string }>((resolve) => {
      socketRef.current?.emit(
        'trip:chat',
        { tripId, senderRole, senderName, text },
        (res: { ok: boolean; error?: string }) => {
          resolve(res);
        }
      );
    });
  };

  const respondToOffer = (tripId: string, driverId: string, action: 'ACCEPT' | 'DECLINE') => {
    return new Promise<{ ok: boolean; error?: string }>((resolve) => {
      socketRef.current?.emit(
        'trip:driver_response',
        { tripId, driverId, action },
        (res: { ok: boolean; error?: string }) => {
          resolve(res);
        }
      );
    });
  };

  const updateTripStatus = (
    tripId: string,
    nextStatus: TripStatus,
    actorRole: 'PASSENGER' | 'DRIVER',
    cancelReason?: string
  ) => {
    return new Promise<{ ok: boolean; error?: string }>((resolve) => {
      socketRef.current?.emit(
        'trip:update_status',
        { tripId, nextStatus, actorRole, cancelReason },
        (res: { ok: boolean; error?: string }) => {
          resolve(res);
        }
      );
    });
  };

  const toggleDriverShift = (driverId: string, online: boolean, coords?: Coordinates) => {
    return new Promise<{ ok: boolean; error?: string }>((resolve) => {
      socketRef.current?.emit(
        'driver:toggle_shift',
        { driverId, online, coords },
        (res: { ok: boolean; error?: string }) => {
          resolve(res);
        }
      );
    });
  };

  const sendDriverPing = (driverId: string, coords: Coordinates, headingDeg?: number) => {
    socketRef.current?.emit('driver:ping', { driverId, coords, headingDeg });
  };

  return {
    snapshot,
    connected,
    refreshState,
    createTrip,
    sendTripMessage,
    respondToOffer,
    updateTripStatus,
    toggleDriverShift,
    sendDriverPing,
  };
}
