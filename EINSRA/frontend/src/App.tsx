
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
} from 'lucide-react'
import { telegramFetch } from './telegram'
import './App.css'


type Job = {
  id: string
  title: string
  company_name: string
  category: string
  location: string
  work_type: string
  salary_optional?: string
}

function App() {
  const [jobs, setJobs] = useState<Job[]>([])
  const [search, setSearch] = useState('')
  const [activeTab, setActiveTab] = useState('Home')
  const [savedJobs, setSavedJobs] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [applications, setApplications] = useState<any[]>([])
const [applicationsLoading, setApplicationsLoading] = useState(false)
const [applicationsError, setApplicationsError] = useState('')

  useEffect(() => {
  const webApp = window.Telegram?.WebApp

  if (!webApp) return

  webApp.ready()
  webApp.expand()
}, [])

  useEffect(() => {
    fetch('http://localhost:5000/api/jobs')
      .then((response) => {
        if (!response.ok) throw new Error('Unable to load jobs')
        return response.json()
      })
      .then((data) => setJobs(data.jobs || []))
      .catch(() => setError('Could not connect to the job server.'))
      .finally(() => setLoading(false))
  }, [])

useEffect(() => {
  if (activeTab !== 'Applications') return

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

  const handleTab = (tab: string) => {
    setActiveTab(tab)

    if (tab === 'Search') {
      document.getElementById('job-search')?.focus()
    }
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
          type="button"
        >
          <Bell size={20} strokeWidth={1.8} />
        </button>
      </header>

      <section className="welcome" id="home">
        <p className="eyebrow">CAREER OPPORTUNITIES</p>
        <h1>
          Find work that
          <br />
          <span>moves you forward.</span>
        </h1>
        <p className="welcome-description">
          Explore opportunities, discover companies and take
          the next step in your career.
        </p>
      </section>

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
            <p>Jobs selected for your next move</p>
          </div>
          <span className="job-count">
  {visibleJobs.length} {visibleJobs.length === 1 ? "job" : "jobs"}
</span>
        </div>

        {loading && <p className="message">Loading opportunities...</p>}

        {!loading && error && (
          <p className="message error-message">{error}</p>
        )}

      {(activeTab === 'Home' || activeTab === 'Saved') &&
  !loading &&
  !error &&
  visibleJobs.length === 0 && (
          <div className="empty-state">
            <BriefcaseBusiness size={28} strokeWidth={1.5} />
            <h3>No jobs found</h3>
            <p>Try another job title or keyword.</p>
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
          <span>Status: {application.status}</span>
        </div>
      </article>
    ))}
  </div>
)}

{(activeTab === 'Home' || activeTab === 'Saved') && (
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
                  onClick={() => {
                    window.alert(
                      `${job.title}\n${job.company_name}\n${job.location}`
                    )
                  }}
                >
                  View details <ArrowUpRight size={16} />
                </button>
              </div>
            </article>
               ))}
        </div>
      )}
      </section>

      <nav className="bottom-nav" aria-label="Main navigation">
        <button
          type="button"
          className={activeTab === 'Home' ? 'active' : ''}
          onClick={() => handleTab('Home')}
        >
          <House size={20} strokeWidth={1.8} />
          <span>Home</span>
        </button>

   <button
  type="button"
  className={activeTab === 'Saved' ? 'active' : ''}
  onClick={() => handleTab('Saved')}
>
  <Bookmark size={20} strokeWidth={1.8} />
  <span>Saved</span>
</button>

        <button
          type="button"
          className={activeTab === 'Applications' ? 'active' : ''}
          onClick={() => handleTab('Applications')}
        >
          <FileText size={20} strokeWidth={1.8} />
          <span>Applications</span>
        </button>

        <button
          type="button"
          className={activeTab === 'Profile' ? 'active' : ''}
          onClick={() => handleTab('Profile')}
        >
          <UserRound size={20} strokeWidth={1.8} />
          <span>Profile</span>
        </button>
      </nav>
    </main>
  )
}

export default App
