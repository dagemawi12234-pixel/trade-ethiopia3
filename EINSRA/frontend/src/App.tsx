
import { useEffect, useMemo, useState } from 'react'
import {
  Search,
  BriefcaseBusiness,
  House,
  FileText,
  UserRound,
  MapPin,
  Clock3,
  Bell,
  ArrowUpRight,
  SlidersHorizontal,
  Bookmark,
  Users,
  UserPlus,
  BookmarkCheck,
  UserCheck,
  ArrowLeft,
} from 'lucide-react'
import { telegramFetch } from './telegram'
import './App.css'


type JobContentSection = {
  id: string
  title: string
  content: string
}

type JobContentSections = {
  responsibilities: string
  requirements: string
  benefits: string
  other: JobContentSection[]
}

type Job = {
  id: string
  title: string
  company_name: string
  category: string
  location: string
  work_type: string
  description?: string
  salary_optional?: string
  deadline?: string | null
  required_experience?: string | null
  education?: string | null
  qualifications?: string | null
  gender_needed?: string | null
  vacancies?: number | null
  salary_type?: string | null
  skills?: string | null
  work_address?: string | null
  content_sections?: JobContentSections
  created_at?: string
}



type Profile = {
  id: number
  telegram_id: string
  role: string
  name: string
  contact: string | null
  age: number | null
  gender: string | null
  status: string
  skills: string | null
  location: string | null
  cv_url: string | null
  portfolio_url: string | null
}

type EmployerCompany = {
  id: number
  name: string
  details: string | null
  verification_status: 'pending' | 'verified' | 'rejected'
  created_at: string
}
type AppNotification = {
  id: number
  application_id: number | null
  title: string
  message: string
  type: string
  is_read: boolean
  created_at: string
}

type AdminCompany = {
  id: number
  name: string
  details: string
  verification_status: 'pending' | 'verified' | 'rejected'
  created_at: string
  owner_name: string
  owner_telegram_id: string
  owner_contact: string | null
}

type AdminUser = {
  id: number
  telegram_id: string | null
  telegram_username: string | null
  name: string
  contact: string | null
  role: 'seeker' | 'employer' | 'admin'
  status: 'active' | 'suspended' | 'deleted'
  created_at: string
  company_name: string | null
  company_verification_status: string | null
}

function App() {
  const [jobs, setJobs] = useState<Job[]>([])
  const [adminJobs, setAdminJobs] = useState<Job[]>([])
  const [adminJobsLoading, setAdminJobsLoading] = useState(false)
  const [adminJobsError, setAdminJobsError] = useState('')
  const [adminJobsMessage, setAdminJobsMessage] = useState('')
  const [adminJobSaving, setAdminJobSaving] = useState(false)
  const [adminJobPublishing, setAdminJobPublishing] = useState<string | null>(null)
  const [adminJobDeleting, setAdminJobDeleting] = useState<string | null>(null)
  const [editingAdminJob, setEditingAdminJob] = useState<string | null>(null)
  const [adminJobForm, setAdminJobForm] = useState<{
  company_id: string
  title: string
  description: string
  category: string
  location: string
  work_type: string
  salary_optional: string
  deadline: string
  required_experience: string
  education: string
  qualifications: string
  gender_needed: string
  vacancies: string
  salary_type: string
  skills: string
  work_address: string
  content_sections: JobContentSections
}>({
    company_id: '',
    title: '',
    description: '',
    category: '',
    location: '',
    work_type: '',
    salary_optional: '',
    deadline: '',
    required_experience: '',
    education: '',
    qualifications: '',
    gender_needed: '',
    vacancies: '',
    salary_type: '',
    skills: '',
    work_address: '',
    content_sections: { responsibilities: '', requirements: '', benefits: '', other: [] },
  })
const [adminCompanies, setAdminCompanies] = useState<AdminCompany[]>([])
const [adminCompaniesLoading, setAdminCompaniesLoading] = useState(false)
const [adminCompaniesError, setAdminCompaniesError] = useState('')
const [adminCompaniesMessage, setAdminCompaniesMessage] = useState('')
const [adminCompanyUpdating, setAdminCompanyUpdating] = useState<number | null>(null)
const [adminUsers, setAdminUsers] = useState<AdminUser[]>([])
const [adminUsersLoading, setAdminUsersLoading] = useState(false)
const [adminUsersError, setAdminUsersError] = useState('')
const [adminUsersMessage, setAdminUsersMessage] = useState('')
const [adminUserUpdating, setAdminUserUpdating] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [activeTab, setActiveTab] = useState('Home')
const [adminSection, setAdminSection] = useState('Overview')
  const [telegramStartHandled, setTelegramStartHandled] = useState(false)
  const [savedJobs, setSavedJobs] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [applications, setApplications] = useState<any[]>([])
const [employerInbox, setEmployerInbox] = useState<any[]>([])
const [employerInboxLoading, setEmployerInboxLoading] = useState(false)
const [employerInboxError, setEmployerInboxError] = useState('')
const [selectedApplicant, setSelectedApplicant] = useState<any | null>(null)
const [employerApplicationUpdating, setEmployerApplicationUpdating] = useState<number | null>(null)
const [applicationsLoading, setApplicationsLoading] = useState(false)
const [applicationsError, setApplicationsError] = useState('')
const [notifications, setNotifications] = useState<AppNotification[]>([])
const [notificationsLoading, setNotificationsLoading] = useState(false)
const [notificationsError, setNotificationsError] = useState('')
const [notificationsUnreadCount, setNotificationsUnreadCount] = useState(0)
const [authReady, setAuthReady] = useState(false)
const [registrationRequired, setRegistrationRequired] = useState(false)
const [showRegistrationForm, setShowRegistrationForm] = useState(false)
const [registrationSubmitting, setRegistrationSubmitting] = useState(false)
const [registrationMessage, setRegistrationMessage] = useState('')
const [registrationCv, setRegistrationCv] = useState<File | null>(null)
const [registrationForm, setRegistrationForm] = useState({
  name: '',
  contact: '',
  age: '',
  gender: '',
  skills: '',
  location: '',
  portfolio_url: '',
})
const [profile, setProfile] = useState<Profile | null>(null)
const [employerCompany, setEmployerCompany] = useState<EmployerCompany | null>(null)
const [profileLoading, setProfileLoading] = useState(false)
const [profileError, setProfileError] = useState('')
const [profileEditing, setProfileEditing] = useState(false)
const [profileSaving, setProfileSaving] = useState(false)
const [profileMessage, setProfileMessage] = useState('')
const [profileForm, setProfileForm] = useState({
  name: '',
  contact: '',
  skills: '',
  location: '',
  portfolio_url: '',
})
const [profileCv, setProfileCv] = useState<File | null>(null)
const [selectedJob, setSelectedJob] = useState<Job | null>(null)
const [showApplicationForm, setShowApplicationForm] = useState(false)


const [applicationForm, setApplicationForm] = useState({
  additional_portfolio_url: '',
  cover_letter: '',
})
const [applicationCv, setApplicationCv] = useState<File | null>(null)
const [applicationSubmitting, setApplicationSubmitting] = useState(false)
const [applicationMessage, setApplicationMessage] = useState('')



useEffect(() => {
  if (activeTab !== 'Dashboard') return

  let cancelled = false

  const loadEmployerInbox = async () => {
    setEmployerInboxLoading(true)
    setEmployerInboxError('')

    try {
      const response = await telegramFetch('/applications/employer/inbox')
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to load applicant inbox')
      }

      if (!cancelled) {
        setEmployerInbox(data.applications || [])
      }
    } catch (error) {
      if (!cancelled) {
        setEmployerInboxError(
          error instanceof Error ? error.message : 'Unable to load applicant inbox'
        )
      }
    } finally {
      if (!cancelled) {
        setEmployerInboxLoading(false)
      }
    }
  }

  loadEmployerInbox()

  return () => {
    cancelled = true
  }
}, [activeTab])

useEffect(() => {
  if (
  ![
    'Admin Dashboard',
    'Seeker Management',
    'Employer Management',
    'Admin Management',
    'Company Management',
    'Job Management',
  ].includes(activeTab)
) return

  let cancelled = false

  const loadAdminCompanies = async () => {
    setAdminCompaniesLoading(true)
    setAdminCompaniesError('')

    try {
      const response = await telegramFetch('/admin/companies')
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to load companies')
      }

      if (!cancelled) {
        setAdminCompanies(data.companies || [])
      }
    } catch (error) {
      if (!cancelled) {
        setAdminCompaniesError(
          error instanceof Error ? error.message : 'Unable to load companies'
        )
      }
    } finally {
      if (!cancelled) {
        setAdminCompaniesLoading(false)
      }
    }
  }

  loadAdminCompanies()
  const loadAdminUsers = async () => {
    setAdminUsersLoading(true)
    setAdminUsersError('')

    try {
      const response = await telegramFetch('/admin/users')
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to load users')
      }

      if (!cancelled) {
        setAdminUsers(data.users || [])
      }
    } catch (error) {
      if (!cancelled) {
        setAdminUsersError(
          error instanceof Error ? error.message : 'Unable to load users'
        )
      }
    } finally {
      if (!cancelled) {
        setAdminUsersLoading(false)
      }
    }
  }

  loadAdminUsers()

  const loadAdminJobs = async () => {
    setAdminJobsLoading(true)
    setAdminJobsError('')

    try {
      const response = await telegramFetch('/admin/jobs')
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to load jobs')
      }

      if (!cancelled) {
        setAdminJobs(data.jobs || [])
      }
    } catch (error) {
      if (!cancelled) {
        setAdminJobsError(
          error instanceof Error ? error.message : 'Unable to load jobs'
        )
      }
    } finally {
      if (!cancelled) {
        setAdminJobsLoading(false)
      }
    }
  }

  loadAdminJobs()

  return () => {
    cancelled = true
  }
}, [activeTab])

  useEffect(() => {
    const webApp = window.Telegram?.WebApp

    if (!webApp) {
      setProfileError("Please open EINSRA inside Telegram.")
      return
    }

    webApp.ready()
    webApp.expand()

    let cancelled = false

    const authenticateTelegramUser = async () => {
      try {
        const response = await telegramFetch('/auth/telegram', {
          method: 'POST',
        })
        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Telegram authentication failed')
        }

        if (cancelled) return

        if (data.registered === false) {
          setRegistrationRequired(true)
          setAuthReady(true)
          return
        }

        setAuthReady(true)
      } catch (error) {
        if (!cancelled) {
          setProfileError(
            error instanceof Error ? error.message : 'Telegram authentication failed'
          )
        }
      }
    }

    authenticateTelegramUser()

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
  if (!authReady) return

  telegramFetch('/jobs')
    .then((response) => {
      if (!response.ok) throw new Error('Unable to load jobs')
      return response.json()
    })
    .then((data) => setJobs(data.jobs || []))
    .catch(() => setError('Could not connect to the job server.'))
    .finally(() => setLoading(false))
}, [authReady])

useEffect(() => {
  const startParam = window.Telegram?.WebApp?.initDataUnsafe?.start_param || new URLSearchParams(window.location.search).get('tab') || ''

  if (!startParam || telegramStartHandled) return

  const match = startParam.match(/^job_(\d+)$/)

  if (match) {
    if (jobs.length === 0) return

    const job = jobs.find((item) => String(item.id) === match[1])

    if (job) {
      setSelectedJob(job)
      if (registrationRequired) setShowRegistrationForm(true)
    }

    setTelegramStartHandled(true)
    return
  }

  const tabMap: Record<string, string> = {
    profile: 'Profile',
    applications: 'Applications',
    notifications: 'Notifications',
    saved: 'Saved',
    home: 'Home',
  }

  const tab = tabMap[startParam.toLowerCase()]

  if (tab) {
    setActiveTab(tab)
  }

  setTelegramStartHandled(true)
}, [jobs, telegramStartHandled, registrationRequired])

  useEffect(() => {
  if (activeTab !== 'Applications' && activeTab !== 'Home') return

  let cancelled = false

  const loadApplications = async () => {
    setApplicationsLoading(true)
    setApplicationsError('')

    try {
      const response = await telegramFetch('/applications/mine')
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to load applications')
      }

      if (!cancelled) {
        setApplications(data.applications || [])
      }
    } catch (error) {
      if (!cancelled) {
        setApplicationsError(
          error instanceof Error ? error.message : 'Unable to load applications'
        )
      }
    } finally {
      if (!cancelled) {
        setApplicationsLoading(false)
      }
    }
  }

  loadApplications()

  return () => {
    cancelled = true
  }
}, [activeTab])

useEffect(() => {
  if (
    activeTab !== 'Notifications' ||
    !authReady ||
    registrationRequired ||
    profile?.role !== 'seeker'
  ) return

  let cancelled = false

  const loadNotifications = async () => {
    setNotificationsLoading(true)
    setNotificationsError('')

    try {
      const response = await telegramFetch('/applications/notifications')
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to load notifications')
      }

      if (!cancelled) {
        setNotifications(data.notifications || [])
        setNotificationsUnreadCount(data.unreadCount || 0)
      }
    } catch (error) {
      if (!cancelled) {
        setNotificationsError(
          error instanceof Error ? error.message : 'Unable to load notifications'
        )
      }
    } finally {
      if (!cancelled) {
        setNotificationsLoading(false)
      }
    }
  }

  loadNotifications()

  return () => {
    cancelled = true
  }
}, [activeTab, authReady, registrationRequired, profile?.role])
useEffect(() => {
  if (!authReady || registrationRequired) return

  if (
    activeTab !== 'Profile' &&
    activeTab !== 'Dashboard' &&
    profile !== null
  ) return

  let cancelled = false

  const loadProfile = async () => {
    setProfileLoading(true)
    setProfileError('')
    setProfileMessage('')

    try {
      const response = await telegramFetch('/profile')
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to load profile')
      }

      if (!cancelled) {
        setProfile(data.profile)
        if (data.profile.role === 'employer') {
          const companyResponse = await telegramFetch('/companies/mine')
          const companyData = await companyResponse.json()

          if (!companyResponse.ok) {
            throw new Error(companyData.message || 'Unable to load company')
          }

          if (!cancelled) {
            setEmployerCompany(companyData.company || null)
          }
        } else {
          setEmployerCompany(null)
        }

        if (activeTab === 'Profile') {
          // Keep the Profile page open for every user role.
        } else if (data.profile.role === 'admin') {
          setActiveTab('Admin Dashboard')
        } else if (data.profile.role === 'employer') {
          setActiveTab('Dashboard')
        }

        setProfileForm({
          name: data.profile.name || '',
          contact: data.profile.contact || '',
          skills: data.profile.skills || '',
          location: data.profile.location || '',
          portfolio_url: data.profile.portfolio_url || '',
        })
      }
    } catch (error) {
      if (!cancelled) {
        setProfileError(
          error instanceof Error ? error.message : 'Unable to load profile'
        )
      }
    } finally {
      if (!cancelled) setProfileLoading(false)
    }
  }

  loadProfile()

  return () => {
    cancelled = true
  }
}, [activeTab, authReady, registrationRequired])

  const filteredJobs = useMemo(() => {
    const keyword = search.toLowerCase().trim()

    if (!keyword) return jobs

    return jobs.filter((job) =>
      [
        job.title,
        job.company_name,
        job.category,
        job.location,
      ]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(keyword))
    )
  }, [jobs, search])
  const savedJobList = jobs.filter((job) =>
  savedJobs.includes(job.id)
)
const handleSaveProfile = async () => {
  setProfileSaving(true)
  setProfileError('')
  setProfileMessage('')

  try {
    const response = await telegramFetch('/profile', {
      method: 'PUT',
      body: JSON.stringify(profile?.role === 'admin' ? { name: profileForm.name, contact: profileForm.contact } : profileForm),
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.message || 'Unable to update profile')
    }

    if (profileCv) {
      const cvFormData = new FormData()
      cvFormData.append('cv', profileCv)

      const cvResponse = await telegramFetch('/profile/cv', {
        method: 'POST',
        body: cvFormData,
      })
      const cvData = await cvResponse.json()

      if (!cvResponse.ok) {
        throw new Error(cvData.message || 'CV upload failed')
      }
    }

    const profileResponse = await telegramFetch('/profile')
    const profileData = await profileResponse.json()

    if (!profileResponse.ok || !profileData.profile) {
      throw new Error(profileData.message || 'Profile updated, but refresh failed')
    }

    setProfile(profileData.profile)
    setProfileCv(null)
    setProfileEditing(false)
    setProfileMessage('Profile updated successfully!')
  } catch (error) {
    setProfileError(
      error instanceof Error ? error.message : 'Unable to update profile'
    )
  } finally {
    setProfileSaving(false)
  }
}
const profileCompletion = Math.round(
  [
    Boolean(profile?.name?.trim()),
    Boolean(profile?.contact?.trim()),
    profile?.age !== null && profile?.age !== undefined,
    Boolean(profile?.gender?.trim()),
    Boolean(profile?.skills?.trim()),
    Boolean(profile?.location?.trim()),
    Boolean(profile?.cv_url),
    Boolean(profile?.portfolio_url?.trim()),
  ].filter(Boolean).length * 12.5
)

const visibleJobs =
  activeTab === 'Saved'
    ? savedJobList
    : activeTab === 'Home'
      ? filteredJobs
      : []

  const toggleSaved = (id: string) => {
    setSavedJobs((previous) =>
      previous.includes(id)
        ? previous.filter((jobId) => jobId !== id)
        : [...previous, id]
    )
  }

const updateCompanyVerification = async (
  companyId: number,
  verificationStatus: 'verified' | 'rejected'
) => {
  setAdminCompanyUpdating(companyId)
  setAdminCompaniesMessage('')
  setAdminCompaniesError('')

  try {
    const response = await telegramFetch(
      `/admin/companies/${companyId}/verification`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          verification_status: verificationStatus,
        }),
      }
    )

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.message || 'Unable to update company')
    }

    setAdminCompanies((current) =>
      current.map((company) =>
        company.id === companyId
          ? { ...company, verification_status: verificationStatus }
          : company
      )
    )

    setAdminCompaniesMessage(
      data.message || 'Company status updated successfully'
    )
  } catch (error) {
    setAdminCompaniesError(
      error instanceof Error ? error.message : 'Unable to update company'
    )
  } finally {
    setAdminCompanyUpdating(null)
  }
}

const updateAdminUser = async (
  userId: number,
  updates: { role?: AdminUser['role']; status?: AdminUser['status'] }
) => {
  setAdminUserUpdating(userId)
  setAdminUsersMessage('')
  setAdminUsersError('')

  try {
    const endpoint = updates.role
      ? `/admin/users/${userId}/role`
      : `/admin/users/${userId}/status`

    const response = await telegramFetch(endpoint, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(updates),
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.message || 'Unable to update user')
    }

    setAdminUsers((current) =>
      current.map((user) =>
        user.id === userId ? { ...user, ...updates } : user
      )
    )

    setAdminUsersMessage(data.message || 'User updated successfully')
  } catch (error) {
    setAdminUsersError(
      error instanceof Error ? error.message : 'Unable to update user'
    )
  } finally {
    setAdminUserUpdating(null)
  }
}

const saveAdminJob = async (action: 'draft' | 'publish' = 'draft') => {
  setAdminJobSaving(true)
  setAdminJobsError('')
  setAdminJobsMessage('')

  const isEditing = Boolean(editingAdminJob)
  const payload = {
    ...adminJobForm,
    company_id: Number(adminJobForm.company_id),
    vacancies: adminJobForm.vacancies
      ? Number(adminJobForm.vacancies)
      : null,
  }

  try {
    const response = await telegramFetch(
      editingAdminJob ? `/admin/jobs/${editingAdminJob}` : '/admin/jobs',
      {
        method: editingAdminJob ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    )

    const data = await response.json()
    if (!response.ok) throw new Error(data.message || 'Unable to save job')

    let actionError = ''
    let successMessage = data.message || 'Job saved successfully'

    if (!isEditing && action === 'publish') {
      const createdJobId = data.job?.id

      if (!createdJobId) {
        actionError = 'Job was saved as a draft, but its ID was not returned. Publish it from the job list.'
      } else {
        const publishResponse = await telegramFetch(
          `/admin/jobs/${createdJobId}/publish`,
          { method: 'POST' }
        )
        const publishData = await publishResponse.json()

        if (!publishResponse.ok) {
          actionError = `Job was saved as a draft, but publishing failed: ${publishData.message || 'Unable to publish job'}`
        } else {
          successMessage = publishData.message || 'Job published to Telegram successfully'
        }
      }
    }

    const jobsResponse = await telegramFetch('/admin/jobs')
    const jobsData = await jobsResponse.json()
    if (!jobsResponse.ok) {
      throw new Error(jobsData.message || 'Job was saved, but the job list could not refresh')
    }

    setAdminJobs(jobsData.jobs || [])
    setEditingAdminJob(null)
    setAdminJobForm({
      company_id: '',
      title: '',
      description: '',
      category: '',
      location: '',
      work_type: '',
      salary_optional: '',
      deadline: '',
      required_experience: '',
      education: '',
      qualifications: '',
      gender_needed: '',
      vacancies: '',
      salary_type: '',
      skills: '',
      work_address: '',
      content_sections: { responsibilities: '', requirements: '', benefits: '', other: [] },
    })

    if (actionError) {
      setAdminJobsError(actionError)
    } else {
      setAdminJobsMessage(successMessage)
    }
  } catch (error) {
    setAdminJobsError(error instanceof Error ? error.message : 'Unable to save job')
  } finally {
    setAdminJobSaving(false)
  }
}
const openEmployerApplication = async (application: any) => {
  setSelectedApplicant(application)

  if (application.seen_at) return

  try {
    const response = await telegramFetch(
      `/applications/employer/${application.application_id}/seen`,
      { method: 'PATCH' }
    )

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.message || 'Unable to mark application as seen')
    }

    const seenAt = data.application?.seen_at || new Date().toISOString()

    setEmployerInbox((current) =>
      current.map((item) =>
        item.application_id === application.application_id
          ? { ...item, seen_at: seenAt }
          : item
      )
    )

    setSelectedApplicant((current: any) =>
      current?.application_id === application.application_id
        ? { ...current, seen_at: seenAt }
        : current
    )
  } catch (error) {
    setEmployerInboxError(
      error instanceof Error ? error.message : 'Unable to mark as seen'
    )
  }
}

const updateEmployerApplication = async (
  applicationId: number,
  status: 'shortlisted' | 'rejected' | 'hired'
) => {
  setEmployerApplicationUpdating(applicationId)
  setEmployerInboxError('')

  try {
    const response = await telegramFetch(
      `/applications/employer/${applicationId}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }
    )

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.message || 'Unable to update application')
    }

    setEmployerInbox((current) =>
      current.map((item) =>
        item.application_id === applicationId
          ? { ...item, status }
          : item
      )
    )

    setSelectedApplicant((current: any) =>
      current?.application_id === applicationId
        ? { ...current, status }
        : current
    )
  } catch (error) {
    setEmployerInboxError(
      error instanceof Error ? error.message : 'Unable to update application'
    )
  } finally {
    setEmployerApplicationUpdating(null)
  }
}

const deleteAdminJob = async (jobId: string) => {
  const confirmed = window.confirm(
    'Are you sure you want to delete this job? This will also remove its Telegram channel post.'
  )

  if (!confirmed) return

  setAdminJobDeleting(jobId)
  setAdminJobsError('')
  setAdminJobsMessage('')

  try {
    const response = await telegramFetch(`/admin/jobs/${jobId}`, {
      method: 'DELETE',
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.message || data.error || 'Unable to delete job')
    }

    const jobsResponse = await telegramFetch('/admin/jobs')
    const jobsData = await jobsResponse.json()

    if (!jobsResponse.ok) {
      throw new Error(jobsData.message || jobsData.error || 'Job deleted, but the job list could not be refreshed')
    }

    setAdminJobs(jobsData.jobs || [])
    setAdminJobsMessage('Job deleted successfully.')
  } catch (error) {
    setAdminJobsError(error instanceof Error ? error.message : 'Unable to delete job')
  } finally {
    setAdminJobDeleting(null)
  }
}
const publishAdminJob = async (jobId: string) => {
  const confirmed = window.confirm(
    'Publish this job to the EINSRA Telegram channel?'
  )

  if (!confirmed) return

  setAdminJobPublishing(jobId)
  setAdminJobsError('')
  setAdminJobsMessage('')

  try {
    const response = await telegramFetch(
      `/admin/jobs/${jobId}/publish`,
      { method: 'POST' }
    )

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.message || 'Unable to publish job')
    }

    setAdminJobs((current) =>
      current.map((job) =>
        String(job.id) === jobId ? { ...job, ...data.job } : job
      )
    )

    setAdminJobsMessage(
      data.message || 'Job published to Telegram channel successfully'
    )
  } catch (error) {
    setAdminJobsError(
      error instanceof Error ? error.message : 'Unable to publish job'
    )
  } finally {
    setAdminJobPublishing(null)
  }
}

 const handleTab = (tab: string) => {
  if (
    profile?.role === 'admin' &&
    ['Home', 'Saved', 'Applications'].includes(tab)
  ) {
    return
  }

  setActiveTab(tab)

  if (tab === 'Search') {
    document.getElementById('job-search')?.focus()
  }
}

const markNotificationRead = async (notificationId: number) => {
  const notification = notifications.find((item) => item.id === notificationId)

  if (!notification || notification.is_read) return

  try {
    const response = await telegramFetch(
      `/applications/notifications/${notificationId}/read`,
      { method: 'PATCH' }
    )
    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.message || 'Unable to update notification')
    }

    setNotifications((current) =>
      current.map((item) =>
        item.id === notificationId ? { ...item, is_read: true } : item
      )
    )
    setNotificationsUnreadCount((current) => Math.max(0, current - 1))
  } catch (error) {
    setNotificationsError(
      error instanceof Error ? error.message : 'Unable to update notification'
    )
  }
}
  const handleRegistrationSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault()
    if (!selectedJob) return

    setRegistrationSubmitting(true)
    setRegistrationMessage('')

    try {
      const response = await telegramFetch('/auth/register-seeker', {
        method: 'POST',
        body: JSON.stringify({
          ...registrationForm,
          age: Number(registrationForm.age),
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Registration failed')
      }

      if (registrationCv) {
        try {
          const cvFormData = new FormData()
          cvFormData.append('cv', registrationCv)

          const cvResponse = await telegramFetch('/profile/cv', {
            method: 'POST',
            body: cvFormData,
          })
          const cvData = await cvResponse.json()

          if (!cvResponse.ok) {
            throw new Error(cvData.message || 'CV upload failed')
          }
        } catch (cvError) {
          setApplicationMessage(
            cvError instanceof Error
              ? `Account created, but CV upload failed: ${cvError.message}. You can upload it later from your profile.`
              : 'Account created, but CV upload failed. You can upload it later from your profile.'
          )
        }
      }

      setProfile(data.user)
      setRegistrationRequired(false)
      setShowRegistrationForm(false)

      setShowApplicationForm(false)
    } catch (error) {
      setRegistrationMessage(
        error instanceof Error ? error.message : 'Registration failed. Please try again.'
      )
    } finally {
      setRegistrationSubmitting(false)
    }
  }

  const handleApplicationSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault()

    if (!selectedJob) return

    setApplicationSubmitting(true)
    setApplicationMessage('')

    try {
      const formData = new FormData()
      formData.append('cover_letter', applicationForm.cover_letter)
      formData.append('additional_portfolio_url', applicationForm.additional_portfolio_url)

      if (applicationCv) {
        formData.append('cv', applicationCv)
      }

      const response = await telegramFetch(
        `/applications/${selectedJob.id}`,
        {
          method: 'POST',
          body: formData,
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Application submission failed')
      }

      setApplicationMessage('Application submitted successfully! Status: Pending Review.')
      setApplicationCv(null)
      setShowApplicationForm(false)
    } catch (error) {
      setApplicationMessage(
        error instanceof Error
          ? error.message
          : 'Something went wrong. Please try again.'
      )
    } finally {
      setApplicationSubmitting(false)
    }
  }

  if (!registrationRequired && !profile) {
    return (
      <main className="app">
        <div className="role-loading-screen">
          <img src="/einsra-logo.png" alt="EINSRA Logo" />
          {profileError ? ( <p role="alert">{profileError}</p> ) : ( <p>Loading EINSRA...</p> )}
        </div>
      </main>
    )
  }

  return (
    <main className="app">
      <header className="topbar">
        <a className="brand" href="#home">
         <img
  className="brand-logo"
 src="/einsra-logo.png"
  alt="EINSRA Logo"
/>
          <span>EINSRA</span>
        </a>

        <button
          className="notification-button"
          aria-label="Notifications"
          onClick={() => handleTab('Notifications')}
          type="button"
        >
          <Bell size={20} strokeWidth={1.8} />
        </button>
      </header>

{profile?.role === 'admin' && activeTab === 'Admin Dashboard' && (
  <section className="admin-navigation">
    <div className="admin-nav-heading">
      <h1>Admin Dashboard</h1>
      <p>Manage your EINSRA platform</p>
    </div>

    <div className="admin-nav-grid">
      {[
        { name: 'Overview', icon: <House size={18} /> },
        { name: 'Seeker Management', icon: <UserRound size={18} /> },
        { name: 'Employer Management', icon: <BriefcaseBusiness size={18} /> },
        { name: 'Admin Management', icon: <UserRound size={18} /> },
        { name: 'Company Management', icon: <BriefcaseBusiness size={18} /> },
        { name: 'Job Management', icon: <FileText size={18} /> },
      ].map((item) => (
        <button
          key={item.name}
          type="button"
       className={adminSection === item.name ? 'active' : ''}
     onClick={() => {
  setAdminSection(item.name)
  handleTab('Admin Dashboard')
}}
        >
          {item.icon}
          <span>{item.name}</span>
        </button>
      ))}
    </div>
  </section>
)}

      {profile?.role === 'seeker' && activeTab === 'Home' && (
  <section className="seeker-dashboard">
    <div className="dashboard-heading">
      <p className="eyebrow">YOUR CAREER OVERVIEW</p>
      <h2>Welcome back, {profile.name || 'Job Seeker'}</h2>
      <p>Keep track of your career progress and activity.</p>
    </div>

    <div className="seeker-stat-grid">
      <button type="button" className="seeker-stat-card" onClick={() => handleTab('Applications')}>
        <span className="seeker-stat-icon"><FileText size={21} /></span>
        <strong>{applications.length}</strong>
        <span>Applications</span>
        <small>View your applications</small>
      </button>

      <button type="button" className="seeker-stat-card" onClick={() => handleTab('Saved')}>
        <span className="seeker-stat-icon"><Bookmark size={21} /></span>
        <strong>{savedJobs.length}</strong>
        <span>Saved Jobs</span>
        <small>Review saved opportunities</small>
      </button>
    </div>

    <button type="button" className="seeker-completion-card" onClick={() => handleTab('Profile')}>
      <div className="completion-card-top">
        <div>
          <span>Profile Completion</span>
          <p>Complete your profile to strengthen your application.</p>
        </div>
        <strong>{profileCompletion}%</strong>
      </div>
      <div className="completion-progress-track">
        <div className="completion-progress-fill" style={{ width: `${profileCompletion}%` }} />
      </div>
      <span className="completion-card-link">View and complete your profile <ArrowUpRight size={16} /></span>
    </button>
  </section>
)}
{profile?.role === 'seeker' && activeTab === 'Saved' && (
  <section className="search-area">
        <div className="search-box">
          <Search size={20} strokeWidth={1.8} />
          <input
            id="job-search"
            type="search"
            placeholder="Job title, company or keyword"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <button
            type="button"
            className="filter-button"
            aria-label="Search filters"
          >
            <SlidersHorizontal size={19} />
          </button>
        </div>
      </section>
)}

      {profile?.role === 'seeker' && (activeTab === 'Saved' || activeTab === 'Applications') && (
  <section className="jobs-section">
        <div className="section-heading">
          <div>
           <h2>
  {activeTab === 'Saved'
    ? 'Saved jobs'
    : activeTab === 'Applications'
      ? 'My applications'
      : activeTab === 'Profile'
        ? 'My profile'
        : 'Latest opportunities'}
</h2>
            <p>{activeTab === 'Applications' ? 'Track the progress of your job applications' : 'Jobs selected for your next move'}</p>
          </div>
          <span className="job-count">
  {activeTab === 'Applications' ? applications.length : visibleJobs.length} {activeTab === 'Applications' ? (applications.length === 1 ? "application" : "applications") : (visibleJobs.length === 1 ? "job" : "jobs")}
</span>
        </div>

        {loading && <p className="message">Loading opportunities...</p>}

        {!loading && error && (
          <p className="message error-message">{error}</p>
        )}

        {activeTab === 'Saved' &&
        !loading &&
        !error &&
        visibleJobs.length === 0 && (
          <div className="empty-state">
            <BriefcaseBusiness size={28} strokeWidth={1.5} />
            <h3>No jobs found</h3>
            <p>New opportunities will appear here.</p>
          </div>
        )}

         {activeTab === 'Applications' && (
  <div className="application-list">
    {applicationsLoading && (
      <p className="message">Loading applications...</p>
    )}

    {applicationsError && (
      <p className="message error-message">{applicationsError}</p>
    )}

    {!applicationsLoading &&
      !applicationsError &&
      applications.length === 0 && (
        <div className="empty-state">
          <FileText size={28} strokeWidth={1.5} />
          <h3>No applications yet</h3>
          <p>Your submitted job applications will appear here.</p>
        </div>
      )}

    {applications.map((application) => (
      <article className="job-card" key={application.id}>
        <h3>{application.job_title}</h3>
        <p className="company-name">{application.company_name}</p>
        <div className="job-meta">
          <span>{application.location}</span>
          <span className={`application-status status-${application.status}`}>Status: {application.status}</span>
        </div>
      </article>
    ))}
  </div>
)}

{activeTab === 'Saved' && (
  <div className="job-list">
          {visibleJobs.map((job) => (
            <article className="job-card" key={job.id}>
              <div className="job-card-top">
                <div className="company-mark">
                  <BriefcaseBusiness size={21} strokeWidth={1.7} />
                  </div>



                <button
                  className={`save-button ${
                    savedJobs.includes(job.id) ? 'is-saved' : ''
                  }`}
                  type="button"
                  aria-label="Save job"
                  onClick={() => toggleSaved(job.id)}
                >
                  <Bookmark
                    size={19}
                    fill={
                      savedJobs.includes(job.id)
                        ? 'currentColor'
                        : 'none'
                    }
                  />
                </button>
              </div>

              <h3>{job.title}</h3>
              <p className="company-name">{job.company_name}</p>

              <div className="job-meta">
                {job.location && (
                  <span>
                    <MapPin size={14} />
                    {job.location}
                  </span>
                )}

                {job.work_type && (
                  <span>
                    <Clock3 size={14} />
                    {job.work_type}
                  </span>
                )}
              </div>

        <div className="job-card-footer">
                <span className="category-label">
                  {job.category || 'General'}
                </span>
                              <button
                  type="button"
                  className="details-button"
                  onClick={() => setSelectedJob(job)}
                  >
                  View details <ArrowUpRight size={16} />
                </button>
              </div>
            </article>
               ))}
        </div>
      )}
      </section>
)}


{activeTab === 'Admin Dashboard' &&
  adminSection === 'Overview' && (
  <section className="jobs-section admin-dashboard admin-overview-page">
    <div className="admin-welcome">
      <div>
        <p className="admin-eyebrow">EINSRA ADMINISTRATION</p>
        <h2>Welcome to your Dashboard</h2>
        <p>Monitor your platform and manage activities from one place.</p>
      </div>
      <div className="admin-welcome-icon">
        <House size={26} />
      </div>
    </div>

    <div className="admin-overview-grid">
      <article className="job-card">
        <h3>Total Users</h3>
        <p>{adminUsers.length}</p>
      </article>

      <article className="job-card">
        <h3>Registered Companies</h3>
        <p>{adminCompanies.length}</p>
      </article>

      <article className="job-card">
        <h3>Published Jobs</h3>
        <p>
          {adminJobs.filter(
            (job) => (job as Job & { status?: string }).status === 'published'
          ).length}
        </p>
      </article>

      <article className="job-card">
        <h3>Pending Verification</h3>
        <p>
          {adminCompanies.filter(
            (company) => company.verification_status === 'pending'
          ).length}
        </p>
      </article>
    </div>
  </section>
)}

{activeTab === 'Admin Dashboard' &&
  adminSection === 'Company Management' && (
 <section className="jobs-section admin-dashboard admin-company-page">
  <button
    type="button"
    className="admin-page-back"
    onClick={() => setAdminSection('Overview')}
  >
    <ArrowLeft size={16} />
  </button>
    <div className="section-heading">
      <div>
        <h2>Company Verification</h2>
        <p>Review and verify employer companies</p>
      </div>
      <span>{adminCompanies.length} Companies</span>
    </div>

    {adminCompaniesLoading && (
      <p className="message">Loading companies...</p>
    )}

    {adminCompaniesError && (
      <p className="message error-message">{adminCompaniesError}</p>
    )}

    {adminCompaniesMessage && (
      <p className="message">{adminCompaniesMessage}</p>
    )}

    {!adminCompaniesLoading &&
      !adminCompaniesError &&
      adminCompanies.length === 0 && (
        <div className="empty-state">
          <BriefcaseBusiness size={28} />
          <h3>No companies registered</h3>
          <p>New employer registrations will appear here.</p>
        </div>
      )}

    {adminCompanies.map((company) => (
      <article className="job-card" key={company.id}>
        <div className="job-card-header">
          <div>
            <h3>{company.name}</h3>
            <p className="company-name">
              Owner: {company.owner_name}
            </p>
          </div>

          <span>{company.verification_status}</span>
        </div>

        <p>{company.details}</p>

        <div className="job-meta">
          <span>Telegram ID: {company.owner_telegram_id}</span>
          <span>
            {new Date(company.created_at).toLocaleDateString()}
          </span>
        </div>

        {company.owner_contact && (
          <p>Contact: {company.owner_contact}</p>
        )}

        {company.verification_status === 'pending' && (<div className="job-card-footer">
            <button
              type="button"
              className="details-button"
              disabled={adminCompanyUpdating === company.id}
              onClick={() =>
                updateCompanyVerification(company.id, 'verified')
              }
            >
              {adminCompanyUpdating === company.id ? 'Updating...' : 'Verify'}
            </button>

            <button
              type="button"
              className="details-button"
              disabled={adminCompanyUpdating === company.id}
              onClick={() =>
                updateCompanyVerification(company.id, 'rejected')
              }
            >
              Reject
            </button>
          </div>
        )}
      </article>
    ))}
  </section>
)}

{activeTab === 'Admin Dashboard' &&
  ['Seeker Management', 'Employer Management', 'Admin Management'].includes(adminSection) && (
 <section className="jobs-section admin-dashboard admin-user-page">
  <button
    type="button"
    className="admin-page-back"
    onClick={() => setAdminSection('Overview')}
  >
    <ArrowLeft size={16} />
  </button>
    <div className="section-heading">
      <div>
        <h2>User Management</h2>
        <p>Manage seekers, employers and administrators</p>
      </div>
      <span>{adminUsers.length} Users</span>
    </div>

    {adminUsersLoading && (
      <p className="message">Loading users...</p>
    )}

    {adminUsersError && (
      <p className="message error-message">{adminUsersError}</p>
    )}

    {adminUsersMessage && (
      <p className="message">{adminUsersMessage}</p>
    )}

    {!adminUsersLoading && adminUsers.length === 0 && (
      <div className="empty-state">
        <h3>No users found</h3>
        <p>Registered users will appear here.</p>
      </div>
    )}

    {adminUsers
  .filter((user) => {
    if (adminSection === 'Seeker Management') return user.role === 'seeker'
    if (adminSection === 'Employer Management') return user.role === 'employer'
    if (adminSection === 'Admin Management') return user.role === 'admin'
    return false
  })
  .map((user) => (
      <article className="job-card" key={user.id}>
        <div className="job-card-header">
          <div>
            <h3>{user.name}</h3>
            <p className="company-name">
              {user.telegram_username
                ? `@${user.telegram_username}`
                : `Telegram ID: ${user.telegram_id || 'Not available'}`}
            </p>
          </div>
          <span>{user.status}</span>
        </div>

        {user.company_name && (
          <p>Company: {user.company_name} ({user.company_verification_status})</p>
        )}

        <div className="job-meta">
          <span>Role: {user.role}</span>
          <span>
            Joined: {new Date(user.created_at).toLocaleDateString()}
          </span>
        </div>

        <div className="job-card-footer">
          <select
            value={user.role}
            disabled={adminUserUpdating === user.id || user.status !== 'active'}
            onChange={(event) =>
              updateAdminUser(user.id, {
                role: event.target.value as AdminUser['role'],
              })
            }
          >
            <option value="seeker">Seeker</option>
            <option value="employer">Employer</option>
            <option value="admin">Admin</option>
          </select>

          {user.status === 'active' ? (
            <button
              type="button"
              className="details-button"
              disabled={adminUserUpdating === user.id}
              onClick={() => updateAdminUser(user.id, { status: 'suspended' })}
            >
              Suspend
            </button>
          ) : (
            <button
              type="button"
              className="details-button"
              disabled={adminUserUpdating === user.id}
              onClick={() => updateAdminUser(user.id, { status: 'active' })}
            >
              Restore
            </button>
          )}
        </div>
      </article>
    ))}
  </section>
)}

{activeTab === 'Admin Dashboard' &&
  adminSection === 'Job Management' && (
  <section className="jobs-section admin-dashboard admin-job-management-page">
  <button
    type="button"
    className="admin-page-back"
    onClick={() => setAdminSection('Overview')}
  >
    <ArrowLeft size={16} />
  </button>
    <div className="section-heading">
      <div>
        <h2>Job Management</h2>
        <p>Create job details and publish them to the EINSRA Telegram channel</p>
      </div>
      <span>{adminJobs.length} Jobs</span>
    </div>

    {adminJobsError && (
      <p className="message error-message">{adminJobsError}</p>
    )}

    {adminJobsMessage && (
      <p className="message">{adminJobsMessage}</p>
    )}

    <article className="job-card admin-job-form">
      <h3>{editingAdminJob ? 'Edit Draft Job' : 'Create New Job'}</h3>

      <h4 className="admin-job-form-section-title">Job Information</h4>
      <label>Verified Company *</label>
      <select
        value={adminJobForm.company_id}
        onChange={(event) =>
          setAdminJobForm((current) => ({
            ...current,
            company_id: event.target.value,
          }))
        }
      >
        <option value="">Select a verified company</option>
        {adminCompanies
          .filter((company) => company.verification_status === 'verified')
          .map((company) => (
            <option key={company.id} value={company.id}>
              {company.name}
            </option>
          ))}
      </select>

      <label>Job Title *</label>
      <input
        value={adminJobForm.title}
        onChange={(event) =>
          setAdminJobForm((current) => ({ ...current, title: event.target.value }))
        }
        placeholder="e.g. Frontend Developer"
      />

      <label>Job Description *</label>
      <textarea
        value={adminJobForm.description}
        onChange={(event) =>
          setAdminJobForm((current) => ({
            ...current,
            description: event.target.value,
          }))
        }
        placeholder="Enter full job description"
        rows={5}
      />

      <label>Category</label>
      <input
        value={adminJobForm.category}
        onChange={(event) =>
          setAdminJobForm((current) => ({ ...current, category: event.target.value }))
        }
        placeholder="e.g. Information Technology"
      />

      <label>Location</label>
      <input
        value={adminJobForm.location}
        onChange={(event) =>
          setAdminJobForm((current) => ({ ...current, location: event.target.value }))
        }
        placeholder="e.g. Addis Ababa"
      />

      <label>Work Type</label>
      <select
        value={adminJobForm.work_type}
        onChange={(event) =>
          setAdminJobForm((current) => ({ ...current, work_type: event.target.value }))
        }
      >
        <option value="">Select work type</option>
        <option value="Full-time">Full-time</option>
        <option value="Part-time">Part-time</option>
        <option value="Contract">Contract</option>
        <option value="Internship">Internship</option>
        <option value="Remote">Remote</option>
      </select>

      <label>Salary</label>
      <input
        value={adminJobForm.salary_optional}
        onChange={(event) =>
          setAdminJobForm((current) => ({
            ...current,
            salary_optional: event.target.value,
          }))
        }
        placeholder="e.g. Negotiable"
      />

      <label>Salary Type</label>
      <input
        value={adminJobForm.salary_type}
        onChange={(event) =>
          setAdminJobForm((current) => ({ ...current, salary_type: event.target.value }))
        }
        placeholder="e.g. Monthly"
      />

      <label>Application Deadline</label>
      <input
        type="date"
        value={adminJobForm.deadline}
        onChange={(event) =>
          setAdminJobForm((current) => ({ ...current, deadline: event.target.value }))
        }
      />

      <h4 className="admin-job-form-section-title">Work Details &amp; Requirements</h4>
      <label>Required Experience</label>
      <input
        value={adminJobForm.required_experience}
        onChange={(event) =>
          setAdminJobForm((current) => ({
            ...current,
            required_experience: event.target.value,
          }))
        }
        placeholder="e.g. 2 years"
      />

      <label>Education</label>
      <input
        value={adminJobForm.education}
        onChange={(event) =>
          setAdminJobForm((current) => ({ ...current, education: event.target.value }))
        }
        placeholder="Required education"
      />

      <label>Qualifications</label>
      <textarea
        value={adminJobForm.qualifications}
        onChange={(event) =>
          setAdminJobForm((current) => ({
            ...current,
            qualifications: event.target.value,
          }))
        }
        rows={3}
        placeholder="Required qualifications"
      />

      <label>Gender Requirement</label>
      <select
        value={adminJobForm.gender_needed}
        onChange={(event) =>
          setAdminJobForm((current) => ({
            ...current,
            gender_needed: event.target.value,
          }))
        }
      >
        <option value="">Any</option>
        <option value="Male">Male</option>
        <option value="Female">Female</option>
      </select>

      <label>Number of Vacancies</label>
      <input
        type="number"
        min="1"
        value={adminJobForm.vacancies}
        onChange={(event) =>
          setAdminJobForm((current) => ({ ...current, vacancies: event.target.value }))
        }
        placeholder="Number of positions"
      />

      <label>Skills</label>
      <textarea
        value={adminJobForm.skills}
        onChange={(event) =>
          setAdminJobForm((current) => ({ ...current, skills: event.target.value }))
        }
        rows={3}
        placeholder="Required skills"
      />

      <label>Work Address</label>
      <input
        value={adminJobForm.work_address}
        onChange={(event) =>
          setAdminJobForm((current) => ({
            ...current,
            work_address: event.target.value,
          }))
        }
        placeholder="Office address"
      />

      <h4 className="admin-job-form-section-title">Job Content Sections</h4>

      <label>Responsibilities</label>
      <textarea
        value={adminJobForm.content_sections.responsibilities}
        onChange={(event) =>
          setAdminJobForm((current) => ({
            ...current,
            content_sections: {
              ...current.content_sections,
              responsibilities: event.target.value,
            },
          }))
        }
        rows={4}
        placeholder="Describe the main responsibilities of this role"
      />

      <label>Requirements</label>
      <textarea
        value={adminJobForm.content_sections.requirements}
        onChange={(event) =>
          setAdminJobForm((current) => ({
            ...current,
            content_sections: {
              ...current.content_sections,
              requirements: event.target.value,
            },
          }))
        }
        rows={4}
        placeholder="Describe the requirements for applicants"
      />

      <label>Benefits</label>
      <textarea
        value={adminJobForm.content_sections.benefits}
        onChange={(event) =>
          setAdminJobForm((current) => ({
            ...current,
            content_sections: {
              ...current.content_sections,
              benefits: event.target.value,
            },
          }))
        }
        rows={4}
        placeholder="Describe the benefits offered"
      />

      <div className="admin-job-other-sections">
        <h4 className="admin-job-form-section-title">Other Sections</h4>
        {adminJobForm.content_sections.other.map((section) => (
          <div key={section.id} className="admin-job-other-section">
            <label>Section Title</label>
            <input
              value={section.title}
              onChange={(event) =>
                setAdminJobForm((current) => ({
                  ...current,
                  content_sections: {
                    ...current.content_sections,
                    other: current.content_sections.other.map((item) =>
                      item.id === section.id
                        ? { ...item, title: event.target.value }
                        : item
                    ),
                  },
                }))
              }
              placeholder="e.g. Working Conditions"
            />
            <label>Section Content</label>
            <textarea
              value={section.content}
              onChange={(event) =>
                setAdminJobForm((current) => ({
                  ...current,
                  content_sections: {
                    ...current.content_sections,
                    other: current.content_sections.other.map((item) =>
                      item.id === section.id
                        ? { ...item, content: event.target.value }
                        : item
                    ),
                  },
                }))
              }
              rows={3}
              placeholder="Enter section details"
            />
            <button
              type="button"
              className="details-button"
              onClick={() =>
                setAdminJobForm((current) => ({
                  ...current,
                  content_sections: {
                    ...current.content_sections,
                    other: current.content_sections.other.filter(
                      (item) => item.id !== section.id
                    ),
                  },
                }))
              }
            >
              Remove Section
            </button>
          </div>
        ))}
        <button
          type="button"
          className="details-button"
          onClick={() =>
            setAdminJobForm((current) => ({
              ...current,
              content_sections: {
                ...current.content_sections,
                other: [
                  ...current.content_sections.other,
                  {
                    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
                    title: '',
                    content: '',
                  },
                ],
              },
            }))
          }
        >
          + Add Other Section
        </button>
      </div>
      <div className="job-card-footer">
        {editingAdminJob ? (
          <>
            <button
              type="button"
              className="details-button"
              disabled={adminJobSaving}
              onClick={() => saveAdminJob('draft')}
            >
              {adminJobSaving ? 'Updating...' : 'Update Job'}
            </button>
            <button
              type="button"
              className="details-button"
              disabled={adminJobSaving}
              onClick={() => {
                setEditingAdminJob(null)
                setAdminJobForm({
                  company_id: '',
                  title: '',
                  description: '',
                  category: '',
                  location: '',
                  work_type: '',
                  salary_optional: '',
                  deadline: '',
                  required_experience: '',
                  education: '',
                  qualifications: '',
                  gender_needed: '',
                  vacancies: '',
                  salary_type: '',
                  skills: '',
                  work_address: '',
                  content_sections: { responsibilities: '', requirements: '', benefits: '', other: [] },
                })
              }}
            >
              Cancel Edit
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="details-button"
              disabled={adminJobSaving}
              onClick={() => saveAdminJob('publish')}
            >
              {adminJobSaving ? 'Processing...' : 'Add Job'}
            </button>
            <button
              type="button"
              className="details-button"
              disabled={adminJobSaving}
              onClick={() => saveAdminJob('draft')}
            >
              {adminJobSaving ? 'Saving...' : 'Save Draft'}
            </button>
          </>
        )}
      </div>
    </article>

    <div className="section-heading">
      <div>
        <h2>Existing Jobs</h2>
        <p>Manage drafts and published channel jobs</p>
      </div>
    </div>

    {adminJobsLoading && <p className="message">Loading jobs...</p>}

    {!adminJobsLoading && adminJobs.length === 0 && (
      <div className="empty-state">
        <FileText size={28} />
        <h3>No jobs created yet</h3>
        <p>Create a job draft using the form above.</p>
      </div>
    )}

    {adminJobs.map((job) => (
      <article className="job-card" key={job.id}>
        <div className="job-card-header">
          <div>
            <h3>{job.title}</h3>
            <p className="company-name">{job.company_name}</p>
          </div>
          <span className={`admin-job-status ${(job as Job & { status?: string }).status === 'published' ? 'is-published' : 'is-draft'}`}>{(job as Job & { status?: string }).status || 'draft'}</span>
        </div>

        <div className="job-meta">
          <span>{job.location || 'Location not set'}</span>
          <span>{job.work_type || 'Work type not set'}</span>
        </div>

        <div className="job-card-footer">
          <button
            type="button"
            className="details-button"
            onClick={() => {
              setEditingAdminJob(job.id)
              setAdminJobForm({
                company_id:
                  String(adminCompanies.find(
                    (company) => company.name === job.company_name
                  )?.id || ''),
                title: job.title || '',
                description: job.description || '',
                category: job.category || '',
                location: job.location || '',
                work_type: job.work_type || '',
                salary_optional: job.salary_optional || '',
                deadline: job.deadline
                  ? String(job.deadline).slice(0, 10)
                  : '',
                required_experience: job.required_experience || '',
                education: job.education || '',
                qualifications: job.qualifications || '',
                gender_needed: job.gender_needed || '',
                vacancies: job.vacancies ? String(job.vacancies) : '',
                salary_type: job.salary_type || '',
                skills: job.skills || '',
                work_address: job.work_address || '',
                content_sections: {
                  responsibilities: job.content_sections?.responsibilities || '',
                  requirements: job.content_sections?.requirements || '',
                  benefits: job.content_sections?.benefits || '',
                  other: Array.isArray(job.content_sections?.other)
                    ? job.content_sections.other
                    : [],
                },
              })
            }}
          >
            Edit Job
          </button>

          {(job as Job & { status?: string }).status === 'draft' && (
            <button
              type="button"
              className="details-button"
              disabled={adminJobPublishing === job.id}
              onClick={() => publishAdminJob(job.id)}
            >
              {adminJobPublishing === job.id ? 'Publishing...' : 'Publish to Telegram'}
            </button>
          )}
          <button
            type="button"
            className="details-button"
            disabled={adminJobDeleting === job.id || adminJobPublishing === job.id}
            onClick={() => deleteAdminJob(job.id)}
          >
            {adminJobDeleting === job.id ? 'Deleting...' : 'Delete Job'}
          </button>
        </div>
      </article>
    ))}
  </section>
)}

{activeTab === 'Dashboard' && (
  <section className="jobs-section employer-inbox-section">
    <div className="employer-dashboard-stats">
      <article className="employer-stat-card">
        <span className="employer-stat-icon"><Users size={19} /></span>
        <strong>{employerInbox.length}</strong>
        <span>Applicants</span>
      </article>

      <article className="employer-stat-card">
        <span className="employer-stat-icon"><UserPlus size={19} /></span>
        <strong>{employerInbox.filter((item) => !item.seen_at).length}</strong>
        <span>New</span>
      </article>

      <article className="employer-stat-card">
        <span className="employer-stat-icon"><BookmarkCheck size={19} /></span>
        <strong>{employerInbox.filter((item) => item.status === 'shortlisted').length}</strong>
        <span>Shortlisted</span>
      </article>

      <article className="employer-stat-card">
        <span className="employer-stat-icon"><UserCheck size={19} /></span>
        <strong>{employerInbox.filter((item) => item.status === 'hired').length}</strong>
        <span>Hired</span>
      </article>
    </div>

    <div className="section-heading employer-inbox-heading">
      <div>
        <h2>Applicant Inbox</h2>
        <p>All applications for your jobs</p>
      </div>
      <span>{employerInbox.length} Applicants</span>
    </div>

    {employerInboxLoading && (
      <p className="message">Loading applicants...</p>
    )}

    {employerInboxError && (
      <p className="message error-message">{employerInboxError}</p>
    )}

    {!employerInboxLoading &&
      !employerInboxError &&
      employerInbox.length === 0 && (
        <div className="empty-state">
          <BriefcaseBusiness size={28} />
          <h3>No applications yet</h3>
          <p>New applications will appear here.</p>
        </div>
      )}

    {!employerInboxLoading &&
      employerInbox.map((application) => (
        <article
          className="job-card employer-applicant-row"
          key={application.application_id}
          onClick={() => openEmployerApplication(application)}
          style={{ cursor: 'pointer' }}
        >
          <div className="employer-applicant-identity">
            <h3>{application.applicant_name || 'Unknown Applicant'}</h3>
            <p className="company-name">{application.job_title}</p>
          </div>

          <span className={`employer-application-status status-${application.status}`}>
            {application.status}
          </span>

          <span className={`employer-seen-status ${application.seen_at ? 'is-seen' : 'is-new'}`}>
            {application.seen_at ? 'Seen' : 'New'}
          </span>

          <span className="employer-applicant-date">
            {new Date(application.created_at).toLocaleDateString()}
          </span>

          <span className="employer-applicant-open">
            <ArrowUpRight size={17} />
          </span>
        </article>
      ))}
  </section>
)}

{selectedApplicant && (
  <div className="profile-card applicant-details employer-applicant-details">
    <div className="section-heading">
      <div>
        <h2>Applicant Profile</h2>
        <p>{selectedApplicant.job_title}</p>
      </div>
      <button
        type="button"
        onClick={() => setSelectedApplicant(null)}
      >
        Close
      </button>
    </div>

    <div className="profile-details">
      <div>
        <span>Full Name</span>
        <p>{selectedApplicant.applicant_name || 'Not provided'}</p>
      </div>
      <div>
        <span>Contact</span>
        <p>{selectedApplicant.applicant_contact || 'Not provided'}</p>
      </div>
      <div>
        <span>Telegram Username</span>
        <p>{selectedApplicant.telegram_username || 'Not provided'}</p>
      </div>
      <div>
        <span>Age</span>
        <p>{selectedApplicant.age ?? 'Not provided'}</p>
      </div>
      <div>
        <span>Gender</span>
        <p>{selectedApplicant.gender || 'Not provided'}</p>
      </div>
      <div>
        <span>Experience</span>
        <p>{selectedApplicant.experience || 'Not provided'}</p>
      </div>
      <div>
        <span>Skills</span>
        <p>{selectedApplicant.skills || 'Not provided'}</p>
      </div>
      <div>
        <span>Location</span>
        <p>{selectedApplicant.location || 'Not provided'}</p>
      </div>
      <div>
        <span>Cover Letter</span>
        <p>{selectedApplicant.cover_letter || 'Not provided'}</p>
      </div>
      <div>
        <span>Additional Information</span>
        <p>{selectedApplicant.additional_info || 'Not provided'}</p>
      </div>
    </div>

  {selectedApplicant.cv_signed_url && (
  <p>
    <a
      href={selectedApplicant.cv_signed_url}
      target="_blank"
      rel="noreferrer"
    >
      View CV
    </a>
  </p>
)}

{selectedApplicant.portfolio_signed_url && (
  <p>
    <a
      href={selectedApplicant.portfolio_signed_url}
      target="_blank"
      rel="noreferrer"
    >
      View Portfolio
    </a>
  </p>
)}

    <div className="job-card-footer">
      <button
        type="button"
        disabled={employerApplicationUpdating === Number(selectedApplicant.application_id)}
        onClick={() => updateEmployerApplication(Number(selectedApplicant.application_id), 'shortlisted')}
      >
        Shortlist
      </button>
      <button
        type="button"
        disabled={employerApplicationUpdating === Number(selectedApplicant.application_id)}
        onClick={() => updateEmployerApplication(Number(selectedApplicant.application_id), 'rejected')}
      >
        Reject
      </button>
      <button
        type="button"
        disabled={employerApplicationUpdating === Number(selectedApplicant.application_id)}
        onClick={() => updateEmployerApplication(Number(selectedApplicant.application_id), 'hired')}
      >
        Hire
      </button>
    </div>
  </div>
)}

{activeTab === 'Profile' && (
  <div className="profile-redesign">
    {profileLoading && <p className="message">Loading profile...</p>}
    {profileError && <p className="message error-message">{profileError}</p>}
    {profileMessage && <p className="message">{profileMessage}</p>}

    {!profileLoading && profile && (
      <>
        <section className={`profile-hero profile-hero-${profile.role}`}>
          <div className="profile-hero-main">
            <div className="profile-avatar">
              <UserRound size={30} />
            </div>
            <div className="profile-hero-text">
              <span className="profile-kicker">EINSRA ACCOUNT</span>
              <h2>{profile.name || 'User Profile'}</h2>
              <p>
                {profile.role === 'seeker'
                  ? 'Job Seeker'
                  : profile.role === 'employer'
                    ? 'Employer'
                    : 'Administrator'}
              </p>
            </div>
          </div>
          <div className="profile-account-status">
            <span>Account status</span>
            <strong>{profile.status || 'Active'}</strong>
          </div>
        </section>

        {profile.role === 'seeker' && (
          <section className="profile-strength-card">
            <div className="profile-strength-heading">
              <div>
                <span className="profile-kicker">PROFILE COMPLETION</span>
                <h3>Your professional profile</h3>
                <p>Complete your details to present yourself to employers.</p>
              </div>
              <strong>{profileCompletion}%</strong>
            </div>
            <div className="profile-strength-track">
              <div style={{ width: `${profileCompletion}%` }} />
            </div>
          </section>
        )}

        <section className="profile-content-card">
          <div className="profile-section-heading">
            <div>
              <span className="profile-kicker">
                {profile.role === 'employer' ? 'COMPANY ACCOUNT' : 'PERSONAL DETAILS'}
              </span>
              <h3>
                {profile.role === 'employer'
                  ? 'Company Profile'
                  : profile.role === 'admin'
                    ? 'Administrator Details'
                    : 'Personal Information'}
              </h3>
            </div>
            {profile.role === 'seeker' && !profileEditing && (
              <button
                type="button"
                className="profile-edit-button"
                onClick={() => setProfileEditing(true)}
              >
                Edit Profile
              </button>
            )}
          </div>

          {profile.role === 'employer' || !profileEditing ? (
            <div className="profile-information-grid">
              <div className="profile-information-item">
                <span>Full Name</span>
                <strong>{profile.name || 'Not provided'}</strong>
              </div>
              <div className="profile-information-item">
                <span>Contact</span>
                <strong>{profile.contact || 'Not provided'}</strong>
              </div>

              {profile.role === 'seeker' && (
                <>
                  <div className="profile-information-item">
                    <span>Skills</span>
                    <strong>{profile.skills || 'Not provided'}</strong>
                  </div>
                  <div className="profile-information-item">
                    <span>Location</span>
                    <strong>{profile.location || 'Not provided'}</strong>
                  </div>
                </>
              )}

              {profile.role === 'employer' && (
                <>
                  <div className="profile-information-item">
                    <span>Company Name</span>
                    <strong>{employerCompany?.name || 'No company registered'}</strong>
                  </div>
                  <div className="profile-information-item">
                    <span>Company Details</span>
                    <strong>{employerCompany?.details || 'Not provided'}</strong>
                  </div>
                  <div className="profile-information-item">
                    <span>Verification Status</span>
                    <strong className={`profile-verification-${employerCompany?.verification_status || 'unavailable'}`}>
                      {employerCompany?.verification_status || 'Not available'}
                    </strong>
                  </div>
                </>
              )}

              {profile.role === 'admin' && (
                <div className="profile-information-item">
                  <span>Role</span>
                  <strong>Administrator</strong>
                </div>
              )}
            </div>
          ) : (
            <form
              className="profile-redesign-form"
              onSubmit={(event) => {
                event.preventDefault()
                handleSaveProfile()
              }}
            >
              <label>Full Name</label>
              <input
                value={profileForm.name}
                onChange={(event) =>
                  setProfileForm({ ...profileForm, name: event.target.value })
                }
                required
              />

              <label>Contact</label>
              <input
                value={profileForm.contact}
                onChange={(event) =>
                  setProfileForm({ ...profileForm, contact: event.target.value })
                }
              />

              {profile.role === 'seeker' && (
                <>
                  <label>Skills</label>
                  <textarea
                    value={profileForm.skills}
                    onChange={(event) =>
                      setProfileForm({ ...profileForm, skills: event.target.value })
                    }
                  />

                  <label>Location</label>
                  <input
                    value={profileForm.location}
                    onChange={(event) =>
                      setProfileForm({ ...profileForm, location: event.target.value })
                    }
                  />

                  <label>Portfolio URL</label>
                  <input
                    type="url"
                    value={profileForm.portfolio_url}
                    onChange={(event) =>
                      setProfileForm({ ...profileForm, portfolio_url: event.target.value })
                    }
                    placeholder="https://your-portfolio.com"
                  />

                  <label>CV / Resume (PDF, max 5MB)</label>
                  <input
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={(event) => {
                      const file = event.target.files?.[0] || null

                      if (file && (
                        file.type !== 'application/pdf' ||
                        !file.name.toLowerCase().endsWith('.pdf')
                      )) {
                        setProfileCv(null)
                        setProfileError('Please select a PDF file.')
                        event.target.value = ''
                        return
                      }

                      if (file && file.size > 5 * 1024 * 1024) {
                        setProfileCv(null)
                        setProfileError('CV file must be 5MB or smaller.')
                        event.target.value = ''
                        return
                      }

                      setProfileCv(file)
                      setProfileError('')
                    }}
                  />
                  <small className="profile-file-note">
                    {profileCv
                      ? `Selected: ${profileCv.name}`
                      : profile.cv_url
                        ? 'A CV is already uploaded. Select a new PDF to replace it.'
                        : 'No CV uploaded yet.'}
                  </small>
                </>
              )}

              <div className="profile-form-actions">
                <button type="submit" className="profile-edit-button" disabled={profileSaving}>
                  {profileSaving ? 'Saving...' : 'Save Changes'}
                </button>
                <button
                  type="button"
                  className="profile-cancel-button"
                  onClick={() => {
                    setProfileEditing(false)
                    setProfileCv(null)
                    setProfileError('')
                    setProfileForm({
                      name: profile.name || '',
                      contact: profile.contact || '',
                      skills: profile.skills || '',
                      location: profile.location || '',
                      portfolio_url: profile.portfolio_url || '',
                    })
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>

        {profile.role === 'seeker' && (
          <section className="profile-content-card profile-resources-card">
            <div className="profile-section-heading">
              <div>
                <span className="profile-kicker">CAREER RESOURCES</span>
                <h3>Documents & Links</h3>
              </div>
            </div>
            <div className="profile-resource-grid">
              <div className="profile-resource-item">
                <div className="profile-resource-icon">
                  <FileText size={21} />
                </div>
                <div className="profile-resource-copy">
                  <strong>CV / Resume</strong>
                  <span>{profile.cv_url ? 'Uploaded' : 'Not uploaded'}</span>
                </div>
                {profile.cv_url && (
                  <a href={profile.cv_url} target="_blank" rel="noreferrer">
                    View <ArrowUpRight size={15} />
                  </a>
                )}
              </div>
              <div className="profile-resource-item">
                <div className="profile-resource-icon">
                  <ArrowUpRight size={21} />
                </div>
                <div className="profile-resource-copy">
                  <strong>Portfolio</strong>
                  <span>{profile.portfolio_url ? 'Added' : 'Not added'}</span>
                </div>
                {profile.portfolio_url && (
                  <a href={profile.portfolio_url} target="_blank" rel="noreferrer">
                    View <ArrowUpRight size={15} />
                  </a>
                )}
              </div>
            </div>
          </section>
        )}
      </>
    )}
  </div>
)}

{profile?.role === 'seeker' && activeTab === 'Notifications' && (
  <section className="profile-section notifications-section">
    <div className="notifications-header">
      <h2>Job Notifications</h2>
      <span>{notificationsUnreadCount} unread</span>
    </div>

    {notificationsLoading && (
      <div className="empty-state">Loading notifications...</div>
    )}

    {!notificationsLoading && notificationsError && (
      <div className="empty-state">{notificationsError}</div>
    )}

    {!notificationsLoading && !notificationsError && notifications.length === 0 && (
      <div className="empty-state">
        <Bell size={28} />
        <h3>No notifications yet</h3>
        <p>Updates about your job applications will appear here.</p>
      </div>
    )}

    {!notificationsLoading && notifications.length > 0 && (
      <div className="notifications-list">
        {notifications.map((notification) => (
          <article
            key={notification.id}
            className={`notification-item ${notification.is_read ? '' : 'notification-unread'}`}
          >
            <div className="notification-item-content">
              <div className="notification-item-heading">
                <h3>{notification.title}</h3>
                {!notification.is_read && <span>New</span>}
              </div>
              <p>{notification.message}</p>
              <time dateTime={notification.created_at}>
                {new Date(notification.created_at).toLocaleString()}
              </time>
            </div>

            {!notification.is_read && (
              <button
                type="button"
                onClick={() => markNotificationRead(notification.id)}
              >
                Mark as read
              </button>
            )}
          </article>
        ))}
      </div>
    )}
  </section>
)}
{selectedJob && !showApplicationForm && (
  <div
    className="job-modal-overlay"
    onClick={() => setSelectedJob(null)}
  >
    <div
      className="job-modal"
      onClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        className="job-details-back"
        onClick={() => setSelectedJob(null)}
        aria-label="Close job details"
      >
        <ArrowLeft size={18} />
      </button>

      <div className="job-details-content">
        <div className="job-details-hero">
          <span className="job-details-category">
            {selectedJob.category || 'General'}
          </span>
          <h2>{selectedJob.title}</h2>
          <p className="job-details-company">{selectedJob.company_name}</p>
        </div>

        <div className="job-details-summary">
          <div className="job-details-info-card">
            <span>Location</span>
            <strong>{selectedJob.location || 'Not specified'}</strong>
          </div>
          <div className="job-details-info-card">
            <span>Job Type</span>
            <strong>{selectedJob.work_type || 'Not specified'}</strong>
          </div>
          <div className="job-details-info-card">
            <span>Vacancies</span>
            <strong>{selectedJob.vacancies ?? 'Not specified'}</strong>
          </div>
          <div className="job-details-info-card">
            <span>Application Deadline</span>
            <strong>
              {selectedJob.deadline
                ? new Date(selectedJob.deadline.slice(0, 10) + 'T00:00:00').toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
                : 'Not specified'}
            </strong>
          </div>
        </div>

        <section className="job-details-section">
          <h3>Job Information</h3>
          <div className="job-details-data-grid">
            <div><span>Posted Date</span><strong>{selectedJob.created_at ? new Date(selectedJob.created_at).toLocaleDateString() : 'Not specified'}</strong></div>
            <div><span>Gender Needed</span><strong>{selectedJob.gender_needed || 'Not specified'}</strong></div>
            <div><span>Education Qualification</span><strong>{selectedJob.education || 'Not specified'}</strong></div>
            <div><span>Experience Level</span><strong>{selectedJob.required_experience || 'Not specified'}</strong></div>
            <div><span>Salary Type</span><strong>{selectedJob.salary_type || 'Not specified'}</strong></div>
            <div><span>Salary</span><strong>{selectedJob.salary_optional || 'Not specified'}</strong></div>
            <div><span>Skills</span><strong>{selectedJob.skills || 'Not specified'}</strong></div>
            <div><span>Work Address</span><strong>{selectedJob.work_address || 'Not specified'}</strong></div>
          </div>
        </section>

        <section className="job-details-section">
          <h3>Job Description</h3>
          <div className="job-details-text">
            {selectedJob.description || 'No description available.'}
          </div>
        </section>

        <section className="job-details-section">
          <h3>Required Qualifications</h3>
          <div className="job-details-text">
            {selectedJob.qualifications || 'Not specified'}
          </div>
        </section>

        {applicationMessage && (
          <p className="job-details-message" role="status">
            {applicationMessage}
          </p>
        )}

        {!showApplicationForm && (
          <button
            type="button"
            className="job-details-apply"
            onClick={async () => {
              setApplicationMessage('')

              try {
                const response = await telegramFetch('/profile')
                const data = await response.json()

                if (!response.ok) {
                  throw new Error(data.message || 'Unable to load profile')
                }

                setProfile(data.profile)

                setApplicationForm({
                  additional_portfolio_url: '',
                  cover_letter: '',
                })
                setApplicationCv(null)
                setShowApplicationForm(true)
              } catch (error) {
                setApplicationMessage(
                  error instanceof Error
                    ? error.message
                    : 'Unable to load your profile'
                )
              }
            }}
          >
            Apply Now
          </button>
        )}
      </div>
    </div>
  </div>
)}
{showRegistrationForm && selectedJob && (
  <div
    className="registration-page"
  >
    <button
      type="button"
      onClick={() => setShowRegistrationForm(false)}
    >
      <ArrowLeft size={18} /> Back to Job Details
    </button>

    <h2>Create Your Seeker Account</h2>
    <p>Register to apply for {selectedJob.title}.</p>

    <form onSubmit={handleRegistrationSubmit}>
      <label>Full Name *</label>
      <input
        required
        type="text"
        value={registrationForm.name}
        onChange={(event) => setRegistrationForm({
          ...registrationForm,
          name: event.target.value,
        })}
      />

      <label>Contact Number *</label>
      <input
        required
        type="tel"
        value={registrationForm.contact}
        onChange={(event) => setRegistrationForm({
          ...registrationForm,
          contact: event.target.value,
        })}
      />

      <label>Age *</label>
      <input
        required
        type="number"
        min="1"
        max="120"
        value={registrationForm.age}
        onChange={(event) => setRegistrationForm({
          ...registrationForm,
          age: event.target.value,
        })}
      />

      <label>Gender *</label>
      <select
        required
        value={registrationForm.gender}
        onChange={(event) => setRegistrationForm({
          ...registrationForm,
          gender: event.target.value,
        })}
      >
        <option value="">Select Gender</option>
        <option value="Male">Male</option>
        <option value="Female">Female</option>
        <option value="Prefer not to say">Prefer not to say</option>
      </select>

      <label>Skills *</label>
      <textarea
        required
        value={registrationForm.skills}
        onChange={(event) => setRegistrationForm({
          ...registrationForm,
          skills: event.target.value,
        })}
      />

      <label>Location *</label>
      <input
        required
        type="text"
        value={registrationForm.location}
        onChange={(event) => setRegistrationForm({
          ...registrationForm,
          location: event.target.value,
        })}
      />

      <label>CV / Resume (Optional - Max 5MB)</label>
      <input
        type="file"
        accept=".pdf,application/pdf"
        onChange={(event) => {
          const file = event.target.files?.[0] ?? null

          if (file && (
            file.type !== 'application/pdf' ||
            !file.name.toLowerCase().endsWith('.pdf')
          )) {
            setRegistrationCv(null)
            setRegistrationMessage('Please select a PDF file.')
            event.target.value = ''
            return
          }

          if (file && file.size > 5 * 1024 * 1024) {
            setRegistrationCv(null)
            setRegistrationMessage('CV file must be 5MB or smaller.')
            event.target.value = ''
            return
          }

          setRegistrationCv(file)
          setRegistrationMessage('')
        }}
      />

      <label>Portfolio URL (Optional)</label>
      <input
        type="url"
        value={registrationForm.portfolio_url}
        onChange={(event) => setRegistrationForm({
          ...registrationForm,
          portfolio_url: event.target.value,
        })}
      />

      {registrationMessage && (
        <p role="alert">{registrationMessage}</p>
      )}

      <button type="submit" disabled={registrationSubmitting}>
        {registrationSubmitting ? 'Registering...' : 'Register & Continue'}
      </button>
    </form>
  </div>
)}

{showApplicationForm && selectedJob && (
  <div
    className="application-page"
  >
    <button
      type="button"
      onClick={() => setShowApplicationForm(false)}
      style={{ marginBottom: '20px' }}
    >
      <ArrowLeft size={18} /> Back to Job Details
    </button>

    <h2>Apply for {selectedJob.title}</h2>
    <p>{selectedJob.company_name}</p>

    <form onSubmit={handleApplicationSubmit}>
      <h3>Application Form</h3>

      <label>Cover Letter *</label>
      <textarea
        required
        value={applicationForm.cover_letter}
        onChange={(event) =>
          setApplicationForm({
            ...applicationForm,
            cover_letter: event.target.value,
          })
        }
        placeholder="Write your cover letter..."
      />

      <label>CV / Resume (Optional - PDF, Max 5MB)</label>
      <input
        type="file"
        accept=".pdf,application/pdf"
        onChange={(event) => {
          const file = event.target.files?.[0] || null

          if (file && (file.type !== 'application/pdf' || file.size > 5 * 1024 * 1024)) {
            setApplicationCv(null)
            setApplicationMessage('Please select a PDF file up to 5MB.')
            event.target.value = ''
            return
          }

          setApplicationMessage('')
          setApplicationCv(file)
        }}
      />

      <label>Portfolio URL (Optional)</label>
      <input
        type="url"
        value={applicationForm.additional_portfolio_url}
        onChange={(event) =>
          setApplicationForm({
            ...applicationForm,
            additional_portfolio_url: event.target.value,
          })
        }
        placeholder="https://..."
      />
      {applicationMessage && (
        <p role="status">{applicationMessage}</p>
      )}

      <button type="submit" disabled={applicationSubmitting}>
        {applicationSubmitting ? 'Submitting...' : 'Submit Application'}
      </button>
    </form>
  </div>
)}


{!selectedJob && !showRegistrationForm && !showApplicationForm && (
<nav className="bottom-nav" aria-label="Main navigation">
  {profile?.role === 'admin' ? (
    <>
      <button
        type="button"
        className={activeTab === 'Admin Dashboard' ? 'active' : ''}
        onClick={() => handleTab('Admin Dashboard')}
      >
        <BriefcaseBusiness size={20} strokeWidth={1.8} />
        <span>Admin</span>
      </button>

      <button
        type="button"
        className={activeTab === 'Profile' ? 'active' : ''}
        onClick={() => handleTab('Profile')}
      >
        <UserRound size={20} strokeWidth={1.8} />
        <span>Profile</span>
      </button>
    </>
  ) : profile?.role === 'employer' ? (
    <>
      <button
        type="button"
        className={activeTab === 'Dashboard' ? 'active' : ''}
        onClick={() => handleTab('Dashboard')}
      >
        <BriefcaseBusiness size={20} strokeWidth={1.8} />
        <span>Dashboard</span>
      </button>

      <button
        type="button"
        className={activeTab === 'Profile' ? 'active' : ''}
        onClick={() => handleTab('Profile')}
      >
        <UserRound size={20} strokeWidth={1.8} />
        <span>Profile</span>
      </button>
    </>
  ) : (
    <>
      <button type="button" className={activeTab === 'Home' ? 'active' : ''} onClick={() => handleTab('Home')}>
        <House size={20} strokeWidth={1.8} />
        <span>Dashboard</span>
      </button>

      <button type="button" className={activeTab === 'Saved' ? 'active' : ''} onClick={() => handleTab('Saved')}>
        <Bookmark size={20} strokeWidth={1.8} />
        <span>Saved Jobs</span>
      </button>

      <button type="button" className={activeTab === 'Applications' ? 'active' : ''} onClick={() => handleTab('Applications')}>
        <FileText size={20} strokeWidth={1.8} />
        <span>Applications</span>
      </button>

      <button type="button" className={activeTab === 'Profile' ? 'active' : ''} onClick={() => handleTab('Profile')}>
        <UserRound size={20} strokeWidth={1.8} />
        <span>Profile</span>
      </button>
    </>
  )}
</nav>
)}
</main>
  )
}
export default App
