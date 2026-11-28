import express from 'express';
import http from 'http';
import path from 'path';
import { Server as SocketIOServer } from 'socket.io';
import { createServer as createViteServer } from 'vite';
import { ENABLE_APPLICATION_APPROVAL_DEBUG } from './src/config/debugFlags';
import { CaMauGoStore } from './src/server/store';
import { DRIVER_DOCUMENT_META } from './src/shared/driverApplication';
import type {
  Coordinates,
  DriverApplicationStatus,
  DriverDocumentKey,
  Landmark,
  TripStatus,
} from './src/shared/types';

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const io = new SocketIOServer(server, {
    cors: { origin: '*' },
  });

  app.use(express.json({ limit: '15mb' }));

  const store = new CaMauGoStore();
  store.setBroadcastHandler(() => {
    io.emit('state:sync', store.getSnapshot());
  });

  // 30s Heartbeat timeout reaper (runs every 5s)
  setInterval(() => {
    store.reapStaleDrivers(Date.now());
  }, 5_000);

  // REST Endpoints
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'CaMauGo', time: Date.now() });
  });

  app.get('/api/state', (_req, res) => {
    res.json(store.getSnapshot());
  });

  app.post('/api/drivers/register', (req, res) => {
    const { name, phone, htxId, licenseNumber, licenseClass, plateNumber, vehicleModel, seats, documents } =
      req.body || {};
    if (!name || !phone || !htxId || !licenseNumber || !plateNumber || !vehicleModel) {
      res.status(400).json({ error: 'Vui lòng điền đầy đủ thông tin hồ sơ tài xế và phương tiện.' });
      return;
    }
    const driver = store.registerDriver({
      name,
      phone,
      htxId,
      licenseNumber,
      licenseClass: licenseClass || 'B2',
      plateNumber,
      vehicleModel,
      seats: seats === 7 ? 7 : seats === 2 ? 2 : 4,
      documents,
    });
    res.status(201).json({ driver });
  });

  app.post('/api/admin/drivers/:id/verify', (req, res) => {
    const { decision, htxRosterConfirmed, rejectionReason } = req.body || {};
    if (decision !== 'APPROVED' && decision !== 'REJECTED') {
      res.status(400).json({ error: 'Quyết định duyệt không hợp lệ.' });
      return;
    }
    const result = store.verifyDriver(req.params.id, decision, Boolean(htxRosterConfirmed), rejectionReason);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ driver: result.driver });
  });

  app.post('/api/partners', (req, res) => {
    const { name, shortName, hotline, province } = req.body || {};
    if (!name || !shortName || !hotline) {
      res.status(400).json({ error: 'Thiếu thông tin đối tác HTX/hãng taxi.' });
      return;
    }
    const partner = store.addPartner({
      name,
      shortName,
      hotline,
      province: province || 'Cà Mau',
    });
    res.status(201).json({ partner });
  });

  app.post('/api/partners/:id/toggle', (req, res) => {
    const partner = store.togglePartnerActive(req.params.id);
    if (!partner) {
      res.status(404).json({ error: 'Không tìm thấy đối tác HTX.' });
      return;
    }
    res.json({ partner });
  });

  app.post('/api/complaints', (req, res) => {
    const { tripId, reason, details } = req.body || {};
    if (!tripId || !reason) {
      res.status(400).json({ error: 'Vui lòng chọn chuyến đi và lý do phản ánh.' });
      return;
    }
    const result = store.createComplaint({ tripId, reason, details: details || '' });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ complaint: result.complaint });
  });

  app.post('/api/complaints/:id/status', (req, res) => {
    const { status } = req.body || {};
    if (!['OPEN', 'FORWARDED_TO_HTX', 'RESOLVED'].includes(status)) {
      res.status(400).json({ error: 'Trạng thái khiếu nại không hợp lệ.' });
      return;
    }
    const complaint = store.updateComplaintStatus(req.params.id, status);
    if (!complaint) {
      res.status(404).json({ error: 'Không tìm thấy khiếu nại.' });
      return;
    }
    res.json({ complaint });
  });

  app.post('/api/trips/:id/rate', (req, res) => {
    const { stars, comment, tags } = req.body || {};
    const result = store.rateTrip(
      req.params.id,
      Number(stars) || 5,
      String(comment || ''),
      Array.isArray(tags) ? tags : undefined
    );
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ trip: result.trip });
  });

  app.post('/api/feedback', (req, res) => {
    const { stars, topic, content, surveyAnswers, screenshotUrl, actorRole, actorName } =
      req.body || {};
    const result = store.submitFeedback({
      stars: Number(stars),
      topic: String(topic || 'Khác'),
      content: String(content || ''),
      surveyAnswers: Array.isArray(surveyAnswers) ? surveyAnswers : undefined,
      screenshotUrl: typeof screenshotUrl === 'string' ? screenshotUrl : undefined,
      actorRole: actorRole === 'DRIVER' ? 'DRIVER' : 'PASSENGER',
      actorName: String(actorName || 'Người dùng CaMauGo'),
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ feedback: result.feedback });
  });

  // --- Driver Application Endpoints (Strictly Scoped per User) ---
  app.get('/api/driver-applications/me', (req, res) => {
    const userId = String(req.header('x-zalo-user-id') || '').trim();
    if (!userId) {
      res.status(401).json({ error: 'Thiếu thông tin định danh người dùng.' });
      return;
    }
    const application = store.getDriverApplicationByUser(userId);
    res.json({ application });
  });

  app.put('/api/driver-applications/draft', (req, res) => {
    const userId = String(req.header('x-zalo-user-id') || '').trim();
    if (!userId) {
      res.status(401).json({ error: 'Thiếu thông tin định danh người dùng.' });
      return;
    }
    const { data, currentStep } = req.body || {};
    const result = store.saveDriverApplicationDraft(userId, data || {}, Number(currentStep) || 1);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ application: result.application });
  });

  app.post('/api/driver-applications/submit', (req, res) => {
    const userId = String(req.header('x-zalo-user-id') || '').trim();
    if (!userId) {
      res.status(401).json({ error: 'Thiếu thông tin định danh người dùng.' });
      return;
    }
    const { data } = req.body || {};
    if (!data || typeof data !== 'object') {
      res.status(400).json({ error: 'Dữ liệu hồ sơ không hợp lệ.' });
      return;
    }
    const result = store.submitDriverApplication(userId, data);
    if (!result.ok) {
      res.status(400).json({ error: result.error, firstErrorStep: result.firstErrorStep });
      return;
    }
    res.status(201).json({ application: result.application });
  });

  app.get('/api/driver-applications/:id/documents/:docKey', (req, res) => {
    const userId = String(req.header('x-zalo-user-id') || '').trim();
    const docKey = req.params.docKey as DriverDocumentKey;
    if (!(docKey in DRIVER_DOCUMENT_META)) {
      res.status(400).json({ error: 'Loại giấy tờ không hợp lệ.' });
      return;
    }
    const result = store.getApplicationDocument(req.params.id, docKey, userId, false);
    if (!result.ok) {
      res.status(result.statusCode).json({ error: result.error });
      return;
    }
    res.json({ docKey, imageUrl: result.imageUrl });
  });

  app.post('/api/debug/driver-applications/simulate-status', (req, res) => {
    if (!ENABLE_APPLICATION_APPROVAL_DEBUG) {
      res.status(403).json({ error: 'Tính năng giả lập duyệt hồ sơ đang tắt.' });
      return;
    }
    const userId = String(req.header('x-zalo-user-id') || '').trim();
    if (!userId) {
      res.status(401).json({ error: 'Thiếu thông tin định danh người dùng.' });
      return;
    }
    const { status, fallbackProfile } = req.body || {};
    const allowed: DriverApplicationStatus[] = [
      'NOT_REGISTERED',
      'DRAFT',
      'PENDING_REVIEW',
      'NEEDS_SUPPLEMENT',
      'APPROVED',
      'REJECTED',
    ];
    if (!allowed.includes(status)) {
      res.status(400).json({ error: 'Trạng thái giả lập không hợp lệ.' });
      return;
    }
    const result = store.simulateDriverApplicationStatus(userId, status, fallbackProfile);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ application: result.application });
  });

  // Real-time Socket.io Handlers
  io.on('connection', (socket) => {
    socket.emit('state:sync', store.getSnapshot());

    socket.on('state:request', () => {
      socket.emit('state:sync', store.getSnapshot());
    });

    socket.on(
      'driver:ping',
      (payload: { driverId: string; coords: Coordinates; headingDeg?: number }) => {
        if (!payload?.driverId || !payload?.coords) return;
        store.updateDriverPing(payload.driverId, payload.coords, payload.headingDeg);
      }
    );

    socket.on(
      'driver:toggle_shift',
      (
        payload: { driverId: string; online: boolean; coords?: Coordinates },
        ack?: (res: { ok: boolean; error?: string }) => void
      ) => {
        const result = store.toggleDriverShift(payload.driverId, payload.online, payload.coords);
        ack?.({ ok: result.ok, error: result.error });
      }
    );

    socket.on(
      'trip:create',
      (
        payload: {
          passengerId: string;
          passengerName: string;
          passengerPhone: string;
          pickup: Landmark;
          dropoff: Landmark;
          serviceType?: 'TAXI_4' | 'TAXI_7' | 'BIKE' | 'EXPRESS';
          scheduledAt?: string;
        },
        ack?: (res: { ok: boolean; tripId?: string; error?: string }) => void
      ) => {
        if (!payload?.pickup || !payload?.dropoff) {
          ack?.({ ok: false, error: 'Thiếu điểm đón hoặc điểm đến.' });
          return;
        }
        const trip = store.createTrip(payload);
        ack?.({ ok: true, tripId: trip.id });
      }
    );

    socket.on(
      'trip:chat',
      (
        payload: {
          tripId: string;
          senderRole: 'PASSENGER' | 'DRIVER';
          senderName: string;
          text: string;
        },
        ack?: (res: { ok: boolean; error?: string }) => void
      ) => {
        const res = store.sendTripMessage(
          payload.tripId,
          payload.senderRole,
          payload.senderName,
          payload.text
        );
        ack?.(res);
      }
    );

    socket.on(
      'trip:driver_response',
      (
        payload: { tripId: string; driverId: string; action: 'ACCEPT' | 'DECLINE' },
        ack?: (res: { ok: boolean; error?: string }) => void
      ) => {
        const result = store.handleDriverOfferResponse(
          payload.tripId,
          payload.driverId,
          payload.action
        );
        ack?.({ ok: result.ok, error: result.error });
      }
    );

    socket.on(
      'trip:update_status',
      (
        payload: {
          tripId: string;
          nextStatus: TripStatus;
          actorRole: 'PASSENGER' | 'DRIVER';
          cancelReason?: string;
        },
        ack?: (res: { ok: boolean; error?: string }) => void
      ) => {
        const result = store.updateTripStatus(
          payload.tripId,
          payload.nextStatus,
          payload.actorRole,
          payload.cancelReason
        );
        ack?.({ ok: result.ok, error: result.error });
      }
    );
  });

  // Vite dev middleware or production static assets
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`CaMauGo server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CaMauGo server:', err);
  process.exit(1);
});
