import { createBrowserRouter } from 'react-router'
import { Dashboard } from '@/components/Dashboard'
import { LoadingState, NotFoundState } from '@/components/ViewState'
import { PublicLayout } from '@/layouts/PublicLayout'
import { PatientLayout } from '@/layouts/PatientLayout'
import { DoctorLayout } from '@/layouts/DoctorLayout'
import { HeadDoctorLayout } from '@/layouts/HeadDoctorLayout'
import { AdminLayout } from '@/layouts/AdminLayout'
import { RoleGuard } from './RoleGuard'
import { featureRoutes } from './featureRoutes'
import { roleHome } from './rolePaths'

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    HydrateFallback: LoadingState,
    children: [
      { index: true, lazy: { Component: () => import('@/features/auth/LandingPage').then(module => module.LandingPage) } },
      { path: 'register', lazy: { Component: () => import('@/features/auth/RegisterPage').then(module => module.RegisterPage) } },
      { path: 'login', lazy: { Component: () => import('@/features/auth/LoginPage').then(module => module.LoginPage) } },
      { path: 'verify-email', lazy: { Component: () => import('@/features/auth/VerifyEmailPage').then(module => module.VerifyEmailPage) } },
      { path: 'forgot-password', lazy: { Component: () => import('@/features/auth/ForgotPasswordPage').then(module => module.ForgotPasswordPage) } },
      { path: '*', element: <NotFoundState /> },
    ],
  },
  {
    path: 'onboarding', element: <RoleGuard role="PATIENT" />,
    children: [{ element: <PatientLayout />, children: [
      { index: true, lazy: { Component: () => import('@/features/onboarding/OnboardingPage').then(module => module.OnboardingPage) } },
    ] }],
  },
  {
    path: 'verify-phone', element: <RoleGuard role="PATIENT" />,
    children: [{ element: <PatientLayout />, children: [
      { index: true, lazy: { Component: () => import('@/features/onboarding/VerifyPhonePage').then(module => module.VerifyPhonePage) } },
    ] }],
  },
  {
    path: 'patient', element: <RoleGuard role="PATIENT" />,
    children: [{ element: <PatientLayout />, children: [
      { index: true, element: <Dashboard title="Tổng quan dinh dưỡng" slot="SCR-PAT-01" /> },
      ...featureRoutes('PATIENT'), { path: '*', element: <NotFoundState home={roleHome.PATIENT} /> },
    ] }],
  },
  {
    path: 'doctor', element: <RoleGuard role="DOCTOR" />,
    children: [{ element: <DoctorLayout />, children: [
      { index: true, element: <Dashboard title="Tổng quan theo dõi" slot="SCR-DOC-01" /> },
      ...featureRoutes('DOCTOR'), { path: '*', element: <NotFoundState home={roleHome.DOCTOR} /> },
    ] }],
  },
  {
    path: 'head-doctor', element: <RoleGuard role="HEAD_DOCTOR" />,
    children: [{ element: <HeadDoctorLayout />, children: [
      { index: true, element: <Dashboard title="Tổng quan khoa" slot="SCR-HD-00" /> },
      ...featureRoutes('HEAD_DOCTOR'), { path: '*', element: <NotFoundState home={roleHome.HEAD_DOCTOR} /> },
    ] }],
  },
  {
    path: 'admin', element: <RoleGuard role="ADMIN" />,
    children: [{ element: <AdminLayout />, children: [
      { index: true, element: <Dashboard title="Tổng quan hệ thống" slot="SCR-ADM-00" /> },
      ...featureRoutes('ADMIN'), { path: '*', element: <NotFoundState home={roleHome.ADMIN} /> },
    ] }],
  },
])
