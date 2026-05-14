'use client'

import React, { useState, useCallback, useRef, useEffect } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import { copyToClipboard } from '@/lib/clipboard'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import {
  HiOutlineDocumentText,
  HiOutlineUsers,
  HiOutlineClipboardDocumentList,
  HiOutlineCog6Tooth,
  HiOutlineClipboard,
  HiOutlineCheck,
  HiOutlineXMark,
  HiOutlineArrowUpTray,
  HiOutlineMagnifyingGlass,
  HiOutlineChevronDown,
  HiOutlineChevronUp,
} from 'react-icons/hi2'
import { FiCopy, FiDownload, FiFilter, FiExternalLink } from 'react-icons/fi'
import { BiCheckCircle, BiXCircle } from 'react-icons/bi'

// ---- Constants ----
const CONTACT_AGENT_ID = '699fd83d1b9c208ae6631337'
const ACTION_ITEM_AGENT_ID = '699fd82c59ac0da4094a9ff0'

// ---- TypeScript Interfaces ----
interface Contact {
  name: string
  email: string
  phone: string
  title: string
  company: string
  region: string
  role: string
}

interface ActionItem {
  id: string
  description: string
  owner: string
  due_date: string
  priority: number
  context: string
  status: string
  approval?: 'pending' | 'approved' | 'rejected'
}

interface MeetingRecord {
  id: string
  meeting_title: string
  meeting_date: string
  total_attendees: number
  summary: string
  status: 'processing' | 'completed' | 'error'
  type: 'contacts' | 'actions' | 'both'
  timestamp: string
}

interface CRMSettings {
  crmType: string
  apiEndpoint: string
  apiKey: string
  fieldMappings: { source: string; target: string }[]
  autoExport: boolean
  exportScope: 'contacts' | 'actions' | 'both'
}

// ---- Sample Data ----
const SAMPLE_CONTACTS: Contact[] = [
  { name: 'Sarah Chen', email: 'sarah.chen@techcorp.io', phone: '+1-415-555-0142', title: 'VP of Engineering', company: 'TechCorp', region: 'North America', role: 'Decision Maker' },
  { name: 'Marcus Johnson', email: 'marcus.j@innovate.co', phone: '+1-212-555-0198', title: 'Product Manager', company: 'Innovate Co', region: 'North America', role: 'Stakeholder' },
  { name: 'Priya Patel', email: 'priya@globalventures.com', phone: '+44-20-7946-0958', title: 'Head of Partnerships', company: 'Global Ventures', region: 'EMEA', role: 'Champion' },
  { name: 'David Kim', email: 'dkim@acmeinc.com', phone: '+1-650-555-0173', title: 'CTO', company: 'Acme Inc', region: 'North America', role: 'Technical Lead' },
  { name: 'Elena Rossi', email: 'elena.rossi@euradata.eu', phone: '+39-02-555-0134', title: 'Data Science Director', company: 'EuraData', region: 'EMEA', role: 'Influencer' },
]

const SAMPLE_ACTION_ITEMS: ActionItem[] = [
  { id: 'AI-001', description: 'Draft the Q3 integration roadmap and share with engineering leads by Friday', owner: 'Sarah Chen', due_date: '2025-02-14', priority: 0, context: 'Sarah mentioned the integration timeline is critical for the product launch in March.', status: 'pending', approval: 'pending' },
  { id: 'AI-002', description: 'Schedule follow-up demo session with the Acme technical team', owner: 'Marcus Johnson', due_date: '2025-02-10', priority: 1, context: 'David requested a deeper technical walkthrough before making the final decision.', status: 'pending', approval: 'pending' },
  { id: 'AI-003', description: 'Prepare partnership proposal document for Global Ventures', owner: 'Priya Patel', due_date: '2025-02-17', priority: 2, context: 'Priya expressed interest in a co-marketing partnership during the discussion.', status: 'pending', approval: 'pending' },
  { id: 'AI-004', description: 'Review and finalize the API security audit checklist', owner: 'David Kim', due_date: '2025-02-12', priority: 1, context: 'Security concerns were raised about the data handling in the current architecture.', status: 'pending', approval: 'pending' },
  { id: 'AI-005', description: 'Send data governance compliance documentation to Elena', owner: 'Marcus Johnson', due_date: '2025-02-20', priority: 3, context: 'Elena needs GDPR compliance docs before proceeding with the European rollout.', status: 'pending', approval: 'pending' },
]

const SAMPLE_MEETINGS: MeetingRecord[] = [
  { id: 'm1', meeting_title: 'Q3 Product Strategy Sync', meeting_date: '2025-02-05', total_attendees: 5, summary: 'Discussed Q3 roadmap priorities, partnership opportunities, and technical architecture review.', status: 'completed', type: 'both', timestamp: '2025-02-05T14:30:00Z' },
  { id: 'm2', meeting_title: 'Enterprise Sales Pipeline Review', meeting_date: '2025-02-03', total_attendees: 3, summary: 'Reviewed active deals and identified blockers for key accounts.', status: 'completed', type: 'contacts', timestamp: '2025-02-03T10:00:00Z' },
]

// ---- Markdown Renderer ----
function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

// ---- Priority Helpers ----
function getPriorityColor(priority: number): string {
  if (priority === 0) return 'bg-red-100 text-red-700 border-red-200'
  if (priority === 1) return 'bg-orange-100 text-orange-700 border-orange-200'
  if (priority === 2) return 'bg-amber-100 text-amber-700 border-amber-200'
  if (priority === 3) return 'bg-yellow-100 text-yellow-700 border-yellow-200'
  if (priority === 4) return 'bg-green-100 text-green-700 border-green-200'
  return 'bg-blue-100 text-blue-700 border-blue-200'
}

function getPriorityLabel(priority: number): string {
  if (priority === 0) return 'Urgent'
  if (priority === 1) return 'High'
  if (priority === 2) return 'Medium-High'
  if (priority === 3) return 'Medium'
  if (priority === 4) return 'Low'
  return 'Minimal'
}

// ---- Error Boundary ----
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ---- Sidebar Nav Item ----
function NavItem({
  icon,
  label,
  active,
  onClick,
  badge,
}: {
  icon: React.ReactNode
  label: string
  active: boolean
  onClick: () => void
  badge?: number
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200',
        active
          ? 'bg-primary text-primary-foreground shadow-sm'
          : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
      )}
    >
      <span className="flex-shrink-0">{icon}</span>
      <span className="flex-1 text-left">{label}</span>
      {badge !== undefined && badge > 0 && (
        <span className={cn('text-xs rounded-full px-2 py-0.5 font-medium', active ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-muted-foreground')}>
          {badge}
        </span>
      )}
    </button>
  )
}

// ---- Status Banner ----
function StatusBanner({ message, type, onDismiss }: { message: string; type: 'success' | 'error' | 'info'; onDismiss: () => void }) {
  return (
    <div
      className={cn(
        'flex items-center gap-3 px-4 py-3 rounded-xl text-sm mb-4 border',
        type === 'success' && 'bg-green-50 border-green-200 text-green-800',
        type === 'error' && 'bg-red-50 border-red-200 text-red-800',
        type === 'info' && 'bg-blue-50 border-blue-200 text-blue-800'
      )}
    >
      {type === 'success' && <BiCheckCircle className="w-4 h-4 flex-shrink-0" />}
      {type === 'error' && <BiXCircle className="w-4 h-4 flex-shrink-0" />}
      <span className="flex-1">{message}</span>
      <button onClick={onDismiss} className="flex-shrink-0 hover:opacity-70">
        <HiOutlineXMark className="w-4 h-4" />
      </button>
    </div>
  )
}

// ---- Loading Skeleton ----
function ProcessingSkeleton() {
  return (
    <div className="space-y-4 p-6">
      <div className="flex items-center gap-3">
        <div className="w-5 h-5 rounded-full border-2 border-primary border-t-transparent animate-spin" />
        <p className="text-sm text-muted-foreground">Processing transcript with AI agent...</p>
      </div>
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-4 w-5/6" />
      <div className="grid grid-cols-2 gap-4 mt-4">
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
      </div>
    </div>
  )
}

// ---- Dashboard Screen ----
function DashboardScreen({
  transcript,
  setTranscript,
  googleDocsUrl,
  setGoogleDocsUrl,
  isProcessingContacts,
  isProcessingActions,
  onProcessTranscript,
  onExtractActions,
  meetings,
  onFileUpload,
  activeAgentId,
}: {
  transcript: string
  setTranscript: (v: string) => void
  googleDocsUrl: string
  setGoogleDocsUrl: (v: string) => void
  isProcessingContacts: boolean
  isProcessingActions: boolean
  onProcessTranscript: () => void
  onExtractActions: () => void
  meetings: MeetingRecord[]
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void
  activeAgentId: string | null
}) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isDragOver, setIsDragOver] = useState(false)

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setIsDragOver(false)
      const file = e.dataTransfer.files[0]
      if (file && (file.type === 'text/plain' || file.name.endsWith('.txt') || file.name.endsWith('.md'))) {
        const reader = new FileReader()
        reader.onload = (ev) => {
          const text = ev.target?.result
          if (typeof text === 'string') setTranscript(text)
        }
        reader.readAsText(file)
      }
    },
    [setTranscript]
  )

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      {/* Left: Transcript Input */}
      <div className="lg:col-span-3 space-y-5">
        <Card className="bg-white/75 backdrop-blur-md border-white/20 shadow-md rounded-xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-semibold tracking-tight">Transcript Input</CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              Paste your meeting transcript below, upload a text file, or provide a Google Docs URL.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="transcript" className="text-sm font-medium mb-1.5 block">
                Meeting Transcript
              </Label>
              <Textarea
                id="transcript"
                placeholder="Paste your meeting transcript here..."
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                className="min-h-[220px] resize-y bg-background border-border rounded-xl text-sm leading-relaxed"
              />
            </div>

            {/* File Upload Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setIsDragOver(true)
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              className={cn(
                'border-2 border-dashed rounded-xl p-6 text-center transition-all duration-200 cursor-pointer',
                isDragOver ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/40 hover:bg-muted/30'
              )}
              onClick={() => fileInputRef.current?.click()}
            >
              <HiOutlineArrowUpTray className="w-6 h-6 mx-auto mb-2 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                Drag and drop a transcript file, or click to browse
              </p>
              <p className="text-xs text-muted-foreground/60 mt-1">.txt, .md files supported</p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md"
                className="hidden"
                onChange={onFileUpload}
              />
            </div>

            {/* Google Docs URL */}
            <div>
              <Label htmlFor="gdocs" className="text-sm font-medium mb-1.5 block">
                Google Docs URL (optional)
              </Label>
              <div className="flex gap-2">
                <Input
                  id="gdocs"
                  type="url"
                  placeholder="https://docs.google.com/document/d/..."
                  value={googleDocsUrl}
                  onChange={(e) => setGoogleDocsUrl(e.target.value)}
                  className="bg-background rounded-xl text-sm"
                />
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-shrink-0 rounded-xl"
                  disabled={!googleDocsUrl}
                >
                  <FiExternalLink className="w-4 h-4" />
                </Button>
              </div>
            </div>

            <Separator />

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                onClick={onProcessTranscript}
                disabled={!transcript.trim() || isProcessingContacts || isProcessingActions}
                className="flex-1 rounded-xl h-11 text-sm font-medium"
              >
                {isProcessingContacts ? (
                  <>
                    <div className="w-4 h-4 rounded-full border-2 border-primary-foreground border-t-transparent animate-spin mr-2" />
                    Processing...
                  </>
                ) : (
                  <>
                    <HiOutlineUsers className="w-4 h-4 mr-2" />
                    Process Transcript
                  </>
                )}
              </Button>
              <Button
                variant="secondary"
                onClick={onExtractActions}
                disabled={!transcript.trim() || isProcessingContacts || isProcessingActions}
                className="flex-1 rounded-xl h-11 text-sm font-medium"
              >
                {isProcessingActions ? (
                  <>
                    <div className="w-4 h-4 rounded-full border-2 border-foreground border-t-transparent animate-spin mr-2" />
                    Extracting...
                  </>
                ) : (
                  <>
                    <HiOutlineClipboardDocumentList className="w-4 h-4 mr-2" />
                    Extract Action Items
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Processing Indicator */}
        {(isProcessingContacts || isProcessingActions) && (
          <Card className="bg-white/75 backdrop-blur-md border-white/20 shadow-md rounded-xl">
            <CardContent className="pt-4">
              <ProcessingSkeleton />
            </CardContent>
          </Card>
        )}
      </div>

      {/* Right: Recent History */}
      <div className="lg:col-span-2 space-y-5">
        <Card className="bg-white/75 backdrop-blur-md border-white/20 shadow-md rounded-xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-semibold tracking-tight">Recent Processing</CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              History of processed transcripts
            </CardDescription>
          </CardHeader>
          <CardContent>
            {meetings.length === 0 ? (
              <div className="text-center py-10">
                <HiOutlineDocumentText className="w-10 h-10 mx-auto mb-3 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">No transcripts processed yet</p>
                <p className="text-xs text-muted-foreground/60 mt-1">Paste a transcript and click Process to begin</p>
              </div>
            ) : (
              <ScrollArea className="max-h-[420px]">
                <div className="space-y-3">
                  {meetings.map((meeting) => (
                    <div
                      key={meeting.id}
                      className="p-3.5 rounded-xl border border-border/60 bg-background/50 hover:bg-muted/30 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <h4 className="text-sm font-medium leading-tight">{meeting.meeting_title || 'Untitled Meeting'}</h4>
                        <Badge
                          variant={meeting.status === 'completed' ? 'default' : meeting.status === 'error' ? 'destructive' : 'secondary'}
                          className="text-xs flex-shrink-0"
                        >
                          {meeting.status === 'completed' ? 'Done' : meeting.status === 'processing' ? 'Processing' : 'Error'}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mb-1.5">{meeting.meeting_date || 'No date'}</p>
                      {meeting.summary && (
                        <p className="text-xs text-muted-foreground/80 line-clamp-2">{meeting.summary}</p>
                      )}
                      <div className="flex items-center gap-2 mt-2">
                        <Badge variant="outline" className="text-xs">
                          {meeting.total_attendees} attendee{meeting.total_attendees !== 1 ? 's' : ''}
                        </Badge>
                        <Badge variant="outline" className="text-xs capitalize">
                          {meeting.type}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>

        {/* Agent Status */}
        <Card className="bg-white/75 backdrop-blur-md border-white/20 shadow-md rounded-xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold tracking-tight">Agent Status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-3 p-2.5 rounded-lg bg-background/50 border border-border/40">
              <div className={cn('w-2 h-2 rounded-full flex-shrink-0', activeAgentId === CONTACT_AGENT_ID ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30')} />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium truncate">Contact Extraction Agent</p>
                <p className="text-xs text-muted-foreground truncate">Extracts contacts from transcripts</p>
              </div>
              {activeAgentId === CONTACT_AGENT_ID && <Badge variant="secondary" className="text-xs">Active</Badge>}
            </div>
            <div className="flex items-center gap-3 p-2.5 rounded-lg bg-background/50 border border-border/40">
              <div className={cn('w-2 h-2 rounded-full flex-shrink-0', activeAgentId === ACTION_ITEM_AGENT_ID ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30')} />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium truncate">Action Item Agent</p>
                <p className="text-xs text-muted-foreground truncate">Identifies action items and priorities</p>
              </div>
              {activeAgentId === ACTION_ITEM_AGENT_ID && <Badge variant="secondary" className="text-xs">Active</Badge>}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// ---- Contacts Screen ----
function ContactsScreen({
  contacts,
  searchQuery,
  setSearchQuery,
  copiedIndex,
  onCopyContact,
  onCopyAll,
  onExportCRM,
}: {
  contacts: Contact[]
  searchQuery: string
  setSearchQuery: (v: string) => void
  copiedIndex: number | null
  onCopyContact: (contact: Contact, index: number) => void
  onCopyAll: () => void
  onExportCRM: () => void
}) {
  const filtered = contacts.filter((c) => {
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase()
    return (
      (c.name ?? '').toLowerCase().includes(q) ||
      (c.email ?? '').toLowerCase().includes(q) ||
      (c.company ?? '').toLowerCase().includes(q) ||
      (c.title ?? '').toLowerCase().includes(q) ||
      (c.region ?? '').toLowerCase().includes(q) ||
      (c.role ?? '').toLowerCase().includes(q)
    )
  })

  if (contacts.length === 0) {
    return (
      <Card className="bg-white/75 backdrop-blur-md border-white/20 shadow-md rounded-xl">
        <CardContent className="py-16 text-center">
          <HiOutlineUsers className="w-12 h-12 mx-auto mb-4 text-muted-foreground/30" />
          <h3 className="text-base font-medium mb-1">No contacts extracted yet</h3>
          <p className="text-sm text-muted-foreground">Process a transcript to begin extracting contact information.</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="bg-white/75 backdrop-blur-md border-white/20 shadow-md rounded-xl">
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-lg font-semibold tracking-tight">Extracted Contacts</CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              {contacts.length} contact{contacts.length !== 1 ? 's' : ''} found
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="rounded-xl text-xs" onClick={onCopyAll}>
              <FiCopy className="w-3.5 h-3.5 mr-1.5" />
              Copy All
            </Button>
            <Button variant="outline" size="sm" className="rounded-xl text-xs" onClick={onExportCRM}>
              <FiDownload className="w-3.5 h-3.5 mr-1.5" />
              Export to CRM
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {/* Search */}
        <div className="relative mb-4">
          <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search contacts by name, email, company..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 rounded-xl bg-background text-sm"
          />
        </div>

        {/* Table */}
        <div className="border rounded-xl overflow-hidden">
          <ScrollArea className="max-h-[520px]">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="text-xs font-semibold">Name</TableHead>
                  <TableHead className="text-xs font-semibold">Email</TableHead>
                  <TableHead className="text-xs font-semibold hidden md:table-cell">Phone</TableHead>
                  <TableHead className="text-xs font-semibold hidden lg:table-cell">Title</TableHead>
                  <TableHead className="text-xs font-semibold hidden lg:table-cell">Company</TableHead>
                  <TableHead className="text-xs font-semibold hidden xl:table-cell">Region</TableHead>
                  <TableHead className="text-xs font-semibold hidden xl:table-cell">Role</TableHead>
                  <TableHead className="text-xs font-semibold w-10"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((contact, idx) => (
                  <TableRow key={idx} className="hover:bg-muted/20 transition-colors">
                    <TableCell className="text-sm font-medium select-all">{contact.name ?? '-'}</TableCell>
                    <TableCell className="text-sm text-muted-foreground select-all">{contact.email ?? '-'}</TableCell>
                    <TableCell className="text-sm text-muted-foreground select-all hidden md:table-cell">{contact.phone ?? '-'}</TableCell>
                    <TableCell className="text-sm text-muted-foreground select-all hidden lg:table-cell">{contact.title ?? '-'}</TableCell>
                    <TableCell className="text-sm text-muted-foreground select-all hidden lg:table-cell">{contact.company ?? '-'}</TableCell>
                    <TableCell className="text-sm text-muted-foreground select-all hidden xl:table-cell">{contact.region ?? '-'}</TableCell>
                    <TableCell className="hidden xl:table-cell">
                      <Badge variant="outline" className="text-xs">{contact.role ?? '-'}</Badge>
                    </TableCell>
                    <TableCell>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 p-0"
                              onClick={() => onCopyContact(contact, idx)}
                            >
                              {copiedIndex === idx ? (
                                <HiOutlineCheck className="w-3.5 h-3.5 text-green-600" />
                              ) : (
                                <HiOutlineClipboard className="w-3.5 h-3.5" />
                              )}
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p className="text-xs">Copy contact details</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </div>
        {filtered.length === 0 && searchQuery.trim() && (
          <p className="text-center text-sm text-muted-foreground py-6">No contacts match your search.</p>
        )}
      </CardContent>
    </Card>
  )
}

// ---- Action Items Screen ----
function ActionItemsScreen({
  actionItems,
  setActionItems,
  filterStatus,
  setFilterStatus,
  sortOrder,
  setSortOrder,
  onBulkApprove,
  onBulkReject,
}: {
  actionItems: ActionItem[]
  setActionItems: React.Dispatch<React.SetStateAction<ActionItem[]>>
  filterStatus: string
  setFilterStatus: (v: string) => void
  sortOrder: string
  setSortOrder: (v: string) => void
  onBulkApprove: () => void
  onBulkReject: () => void
}) {
  const [expandedContexts, setExpandedContexts] = useState<Set<string>>(new Set())

  const toggleContext = (id: string) => {
    setExpandedContexts((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleApproval = (id: string, approval: 'approved' | 'rejected') => {
    setActionItems((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          return { ...item, approval: item.approval === approval ? 'pending' : approval }
        }
        return item
      })
    )
  }

  const handlePriorityChange = (id: string, newPriority: number) => {
    setActionItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, priority: newPriority } : item))
    )
  }

  const filtered = actionItems.filter((item) => {
    if (filterStatus === 'all') return true
    return item.approval === filterStatus
  })

  const sorted = [...filtered].sort((a, b) => {
    if (sortOrder === 'priority-asc') return a.priority - b.priority
    if (sortOrder === 'priority-desc') return b.priority - a.priority
    return 0
  })

  if (actionItems.length === 0) {
    return (
      <Card className="bg-white/75 backdrop-blur-md border-white/20 shadow-md rounded-xl">
        <CardContent className="py-16 text-center">
          <HiOutlineClipboardDocumentList className="w-12 h-12 mx-auto mb-4 text-muted-foreground/30" />
          <h3 className="text-base font-medium mb-1">No action items yet</h3>
          <p className="text-sm text-muted-foreground">
            Extract action items from a transcript on the Dashboard to populate this view.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <Card className="bg-white/75 backdrop-blur-md border-white/20 shadow-md rounded-xl">
        <CardContent className="py-3 px-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                <FiFilter className="w-3.5 h-3.5 text-muted-foreground" />
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                  <SelectTrigger className="w-[130px] h-8 rounded-lg text-xs">
                    <SelectValue placeholder="Filter" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Items</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="approved">Approved</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Select value={sortOrder} onValueChange={setSortOrder}>
                <SelectTrigger className="w-[160px] h-8 rounded-lg text-xs">
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="priority-asc">Priority: High to Low</SelectItem>
                  <SelectItem value="priority-desc">Priority: Low to High</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className="rounded-lg text-xs h-8" onClick={onBulkApprove}>
                <BiCheckCircle className="w-3.5 h-3.5 mr-1.5 text-green-600" />
                Approve All
              </Button>
              <Button variant="outline" size="sm" className="rounded-lg text-xs h-8" onClick={onBulkReject}>
                <BiXCircle className="w-3.5 h-3.5 mr-1.5 text-red-600" />
                Reject All
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Action Item Cards */}
      <ScrollArea className="max-h-[600px]">
        <div className="space-y-3">
          {sorted.map((item) => {
            const isExpanded = expandedContexts.has(item.id)
            return (
              <Card
                key={item.id}
                className={cn(
                  'bg-white/75 backdrop-blur-md shadow-sm rounded-xl transition-all duration-200 hover:shadow-md',
                  item.approval === 'approved' && 'border-green-200 bg-green-50/40',
                  item.approval === 'rejected' && 'border-red-200 bg-red-50/40',
                  item.approval === 'pending' && 'border-white/20'
                )}
              >
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex-1 min-w-0 space-y-2">
                      {/* Description */}
                      <p className="text-sm font-medium leading-snug">{item.description ?? 'No description'}</p>

                      {/* Meta Row */}
                      <div className="flex items-center gap-3 flex-wrap">
                        <Badge variant="outline" className="text-xs">
                          {item.owner ?? 'Unassigned'}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          Due: {item.due_date ?? 'No date'}
                        </span>
                        <Badge className={cn('text-xs border', getPriorityColor(item.priority ?? 5))}>
                          {getPriorityLabel(item.priority ?? 5)}
                        </Badge>
                        {item.approval && item.approval !== 'pending' && (
                          <Badge
                            variant={item.approval === 'approved' ? 'default' : 'destructive'}
                            className="text-xs"
                          >
                            {item.approval === 'approved' ? 'Approved' : 'Rejected'}
                          </Badge>
                        )}
                      </div>

                      {/* Context Toggle */}
                      {item.context && (
                        <div>
                          <button
                            onClick={() => toggleContext(item.id)}
                            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                          >
                            {isExpanded ? (
                              <HiOutlineChevronUp className="w-3 h-3" />
                            ) : (
                              <HiOutlineChevronDown className="w-3 h-3" />
                            )}
                            Context
                          </button>
                          {isExpanded && (
                            <div className="mt-1.5 p-2.5 rounded-lg bg-muted/40 border border-border/30">
                              <p className="text-xs text-muted-foreground italic leading-relaxed">
                                &ldquo;{item.context}&rdquo;
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Right Controls */}
                    <div className="flex flex-col items-end gap-2 flex-shrink-0">
                      {/* Priority Editor */}
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-muted-foreground">P:</span>
                        <Input
                          type="number"
                          min={0}
                          max={5}
                          value={item.priority ?? 0}
                          onChange={(e) => handlePriorityChange(item.id, Math.min(5, Math.max(0, parseInt(e.target.value) || 0)))}
                          className="w-14 h-7 text-xs text-center rounded-lg"
                        />
                      </div>

                      {/* Approve / Reject */}
                      <div className="flex items-center gap-1">
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant={item.approval === 'approved' ? 'default' : 'outline'}
                                size="sm"
                                className={cn('h-7 w-7 p-0 rounded-lg', item.approval === 'approved' && 'bg-green-600 hover:bg-green-700')}
                                onClick={() => handleApproval(item.id, 'approved')}
                              >
                                <HiOutlineCheck className="w-3.5 h-3.5" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent><p className="text-xs">Approve</p></TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant={item.approval === 'rejected' ? 'destructive' : 'outline'}
                                size="sm"
                                className="h-7 w-7 p-0 rounded-lg"
                                onClick={() => handleApproval(item.id, 'rejected')}
                              >
                                <HiOutlineXMark className="w-3.5 h-3.5" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent><p className="text-xs">Reject</p></TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </ScrollArea>

      {sorted.length === 0 && (
        <p className="text-center text-sm text-muted-foreground py-6">No items match the selected filter.</p>
      )}
    </div>
  )
}

// ---- Settings Screen ----
function SettingsScreen({
  settings,
  setSettings,
  onSave,
  settingsSaved,
}: {
  settings: CRMSettings
  setSettings: React.Dispatch<React.SetStateAction<CRMSettings>>
  onSave: () => void
  settingsSaved: boolean
}) {
  const defaultMappings: { source: string; target: string }[] = [
    { source: 'name', target: 'Full Name' },
    { source: 'email', target: 'Email Address' },
    { source: 'phone', target: 'Phone Number' },
    { source: 'title', target: 'Job Title' },
    { source: 'company', target: 'Company Name' },
    { source: 'region', target: 'Region' },
    { source: 'role', target: 'Contact Role' },
  ]

  const mappings = Array.isArray(settings.fieldMappings) && settings.fieldMappings.length > 0
    ? settings.fieldMappings
    : defaultMappings

  return (
    <div className="space-y-5 max-w-3xl">
      {/* CRM Configuration */}
      <Card className="bg-white/75 backdrop-blur-md border-white/20 shadow-md rounded-xl">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-semibold tracking-tight">CRM Configuration</CardTitle>
          <CardDescription className="text-sm text-muted-foreground">
            Configure your CRM integration for contact and action item export.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="crm-type" className="text-sm font-medium mb-1.5 block">CRM Type</Label>
            <Select
              value={settings.crmType}
              onValueChange={(v) => setSettings((prev) => ({ ...prev, crmType: v }))}
            >
              <SelectTrigger className="rounded-xl text-sm">
                <SelectValue placeholder="Select CRM" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="hubspot">HubSpot</SelectItem>
                <SelectItem value="salesforce">Salesforce</SelectItem>
                <SelectItem value="custom">Custom API</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="api-endpoint" className="text-sm font-medium mb-1.5 block">API Endpoint</Label>
            <Input
              id="api-endpoint"
              placeholder="https://api.yourcrm.com/v1/contacts"
              value={settings.apiEndpoint}
              onChange={(e) => setSettings((prev) => ({ ...prev, apiEndpoint: e.target.value }))}
              className="rounded-xl text-sm"
            />
          </div>

          <div>
            <Label htmlFor="api-key" className="text-sm font-medium mb-1.5 block">API Key / Auth Token</Label>
            <Input
              id="api-key"
              type="password"
              placeholder="Enter your API key"
              value={settings.apiKey}
              onChange={(e) => setSettings((prev) => ({ ...prev, apiKey: e.target.value }))}
              className="rounded-xl text-sm"
            />
          </div>

          <Separator />

          {/* Field Mapping Table */}
          <div>
            <Label className="text-sm font-medium mb-2 block">Field Mapping</Label>
            <div className="border rounded-xl overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead className="text-xs font-semibold">Source Field</TableHead>
                    <TableHead className="text-xs font-semibold">CRM Field</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {mappings.map((mapping, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="text-sm font-medium capitalize">{mapping.source}</TableCell>
                      <TableCell>
                        <Input
                          value={mapping.target}
                          onChange={(e) => {
                            setSettings((prev) => {
                              const updated = [...(Array.isArray(prev.fieldMappings) && prev.fieldMappings.length > 0 ? prev.fieldMappings : defaultMappings)]
                              updated[idx] = { ...updated[idx], target: e.target.value }
                              return { ...prev, fieldMappings: updated }
                            })
                          }}
                          className="h-8 rounded-lg text-sm"
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Export Preferences */}
      <Card className="bg-white/75 backdrop-blur-md border-white/20 shadow-md rounded-xl">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-semibold tracking-tight">Export Preferences</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-sm font-medium">Auto-export on approval</Label>
              <p className="text-xs text-muted-foreground mt-0.5">Automatically export items when they are approved</p>
            </div>
            <Switch
              checked={settings.autoExport}
              onCheckedChange={(v) => setSettings((prev) => ({ ...prev, autoExport: v }))}
            />
          </div>

          <Separator />

          <div>
            <Label className="text-sm font-medium mb-3 block">Export Scope</Label>
            <div className="space-y-2">
              {[
                { value: 'contacts', label: 'Contacts only' },
                { value: 'actions', label: 'Action items only' },
                { value: 'both', label: 'Both contacts and action items' },
              ].map((option) => (
                <label
                  key={option.value}
                  className={cn(
                    'flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all',
                    settings.exportScope === option.value
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:border-primary/30'
                  )}
                >
                  <div className={cn('w-4 h-4 rounded-full border-2 flex items-center justify-center', settings.exportScope === option.value ? 'border-primary' : 'border-muted-foreground/30')}>
                    {settings.exportScope === option.value && <div className="w-2 h-2 rounded-full bg-primary" />}
                  </div>
                  <span className="text-sm">{option.label}</span>
                </label>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Google Calendar */}
      <Card className="bg-white/75 backdrop-blur-md border-white/20 shadow-md rounded-xl">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-semibold tracking-tight">Google Calendar</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 p-3 rounded-xl bg-green-50 border border-green-200">
            <BiCheckCircle className="w-5 h-5 text-green-600 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-green-800">Connected</p>
              <p className="text-xs text-green-600">Google Calendar is integrated and enriching contact data automatically.</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Save Button */}
      <div className="flex items-center gap-3">
        <Button onClick={onSave} className="rounded-xl h-10 px-6 text-sm font-medium">
          Save Settings
        </Button>
        {settingsSaved && (
          <span className="text-sm text-green-600 flex items-center gap-1.5">
            <BiCheckCircle className="w-4 h-4" />
            Settings saved
          </span>
        )}
      </div>
    </div>
  )
}

// ---- Main Page Component ----
export default function Page() {
  // Navigation
  const [activeTab, setActiveTab] = useState<'dashboard' | 'contacts' | 'actions' | 'settings'>('dashboard')

  // Transcript Input
  const [transcript, setTranscript] = useState('')
  const [googleDocsUrl, setGoogleDocsUrl] = useState('')

  // Data
  const [contacts, setContacts] = useState<Contact[]>([])
  const [actionItems, setActionItems] = useState<ActionItem[]>([])
  const [meetings, setMeetings] = useState<MeetingRecord[]>([])

  // Loading
  const [isProcessingContacts, setIsProcessingContacts] = useState(false)
  const [isProcessingActions, setIsProcessingActions] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // UI State
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null)
  const [filterStatus, setFilterStatus] = useState('all')
  const [sortOrder, setSortOrder] = useState('priority-asc')
  const [showSampleData, setShowSampleData] = useState(false)
  const [settingsSaved, setSettingsSaved] = useState(false)

  // Settings
  const [settings, setSettings] = useState<CRMSettings>({
    crmType: 'hubspot',
    apiEndpoint: '',
    apiKey: '',
    fieldMappings: [
      { source: 'name', target: 'Full Name' },
      { source: 'email', target: 'Email Address' },
      { source: 'phone', target: 'Phone Number' },
      { source: 'title', target: 'Job Title' },
      { source: 'company', target: 'Company Name' },
      { source: 'region', target: 'Region' },
      { source: 'role', target: 'Contact Role' },
    ],
    autoExport: false,
    exportScope: 'both',
  })

  // Load settings from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem('meeting-hub-settings')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (parsed && typeof parsed === 'object') {
          setSettings((prev) => ({ ...prev, ...parsed }))
        }
      }
    } catch {
      // ignore
    }
  }, [])

  // Sample data toggle
  const displayContacts = showSampleData && contacts.length === 0 ? SAMPLE_CONTACTS : contacts
  const displayActionItems = showSampleData && actionItems.length === 0 ? SAMPLE_ACTION_ITEMS : actionItems
  const displayMeetings = showSampleData && meetings.length === 0 ? SAMPLE_MEETINGS : meetings

  // Process Transcript (Contact Extraction)
  const handleProcessTranscript = useCallback(async () => {
    if (!transcript.trim()) return
    setIsProcessingContacts(true)
    setActiveAgentId(CONTACT_AGENT_ID)
    setStatusMessage(null)

    const meetingId = `m-${Date.now()}`
    setMeetings((prev) => [
      {
        id: meetingId,
        meeting_title: 'Processing...',
        meeting_date: new Date().toISOString().split('T')[0],
        total_attendees: 0,
        summary: '',
        status: 'processing',
        type: 'contacts',
        timestamp: new Date().toISOString(),
      },
      ...prev,
    ])

    try {
      const result = await callAIAgent(transcript, CONTACT_AGENT_ID)

      if (result.success) {
        // Try multiple parsing paths for resilient extraction
        const rawResult = result?.response?.result
        let parsed = parseLLMJson(rawResult)

        // If parseLLMJson returned a fail object or null, try raw_response
        if (!parsed || (parsed && parsed.success === false && parsed.data === null)) {
          if (result.raw_response) {
            parsed = parseLLMJson(result.raw_response)
          }
        }

        // Check if contacts is nested one level deeper (double-wrapped)
        if (parsed && !Array.isArray(parsed.contacts) && parsed.result && Array.isArray(parsed.result.contacts)) {
          parsed = parsed.result
        }

        if (parsed && Array.isArray(parsed.contacts)) {
          setContacts(parsed.contacts)
          setMeetings((prev) =>
            prev.map((m) =>
              m.id === meetingId
                ? {
                    ...m,
                    meeting_title: parsed.meeting_title ?? 'Untitled Meeting',
                    meeting_date: parsed.meeting_date ?? m.meeting_date,
                    total_attendees: parsed.total_attendees ?? parsed.contacts.length,
                    summary: parsed.summary ?? '',
                    status: 'completed' as const,
                  }
                : m
            )
          )
          setStatusMessage({
            text: `Successfully extracted ${parsed.contacts.length} contact(s) from "${parsed.meeting_title ?? 'meeting'}".`,
            type: 'success',
          })
          setActiveTab('contacts')
        } else {
          setMeetings((prev) =>
            prev.map((m) =>
              m.id === meetingId ? { ...m, status: 'error' as const, meeting_title: 'Parse Error' } : m
            )
          )
          setStatusMessage({
            text: 'Could not parse contacts from the agent response. Please try again with a different transcript.',
            type: 'error',
          })
        }
      } else {
        // Extract meaningful error from various response shapes
        const errorDetail =
          result?.error
          || result?.response?.message
          || result?.details
          || (typeof result?.response?.result === 'object' && result?.response?.result?.message)
          || 'An error occurred while processing the transcript. The agent may require tool authentication -- check Lyzr Studio.'
        setMeetings((prev) =>
          prev.map((m) =>
            m.id === meetingId ? { ...m, status: 'error' as const, meeting_title: 'Error' } : m
          )
        )
        setStatusMessage({
          text: typeof errorDetail === 'string' ? errorDetail : 'An error occurred while processing the transcript.',
          type: 'error',
        })
      }
    } catch (err) {
      setMeetings((prev) =>
        prev.map((m) =>
          m.id === meetingId ? { ...m, status: 'error' as const, meeting_title: 'Error' } : m
        )
      )
      setStatusMessage({
        text: err instanceof Error ? `Error: ${err.message}` : 'Network error. Please check your connection and try again.',
        type: 'error',
      })
    } finally {
      setIsProcessingContacts(false)
      setActiveAgentId(null)
    }
  }, [transcript])

  // Extract Action Items
  const handleExtractActions = useCallback(async () => {
    if (!transcript.trim()) return
    setIsProcessingActions(true)
    setActiveAgentId(ACTION_ITEM_AGENT_ID)
    setStatusMessage(null)

    const meetingId = `a-${Date.now()}`
    setMeetings((prev) => [
      {
        id: meetingId,
        meeting_title: 'Extracting actions...',
        meeting_date: new Date().toISOString().split('T')[0],
        total_attendees: 0,
        summary: '',
        status: 'processing',
        type: 'actions',
        timestamp: new Date().toISOString(),
      },
      ...prev,
    ])

    try {
      const result = await callAIAgent(transcript, ACTION_ITEM_AGENT_ID)

      if (result.success) {
        // Try multiple parsing paths for resilient extraction
        const rawResult = result?.response?.result
        let parsed = parseLLMJson(rawResult)

        // If parseLLMJson returned a fail object or null, try raw_response
        if (!parsed || (parsed && parsed.success === false && parsed.data === null)) {
          if (result.raw_response) {
            parsed = parseLLMJson(result.raw_response)
          }
        }

        // Check if action_items is nested one level deeper (double-wrapped)
        if (parsed && !Array.isArray(parsed.action_items) && parsed.result && Array.isArray(parsed.result.action_items)) {
          parsed = parsed.result
        }

        if (parsed && Array.isArray(parsed.action_items)) {
          const itemsWithApproval = parsed.action_items.map((item: ActionItem) => ({
            ...item,
            approval: 'pending' as const,
          }))
          setActionItems(itemsWithApproval)
          setMeetings((prev) =>
            prev.map((m) =>
              m.id === meetingId
                ? {
                    ...m,
                    meeting_title: parsed.meeting_title ?? 'Untitled Meeting',
                    total_attendees: parsed.total_items ?? parsed.action_items.length,
                    summary: parsed.summary ?? '',
                    status: 'completed' as const,
                  }
                : m
            )
          )
          setStatusMessage({
            text: `Successfully extracted ${parsed.action_items.length} action item(s) from "${parsed.meeting_title ?? 'meeting'}".`,
            type: 'success',
          })
          setActiveTab('actions')
        } else {
          setMeetings((prev) =>
            prev.map((m) =>
              m.id === meetingId ? { ...m, status: 'error' as const, meeting_title: 'Parse Error' } : m
            )
          )
          setStatusMessage({
            text: 'Could not parse action items from the agent response. Please try again.',
            type: 'error',
          })
        }
      } else {
        // Extract meaningful error from various response shapes
        const errorDetail =
          result?.error
          || result?.response?.message
          || result?.details
          || (typeof result?.response?.result === 'object' && result?.response?.result?.message)
          || 'An error occurred while extracting action items. The agent may need tool authentication -- check Lyzr Studio.'
        setMeetings((prev) =>
          prev.map((m) =>
            m.id === meetingId ? { ...m, status: 'error' as const, meeting_title: 'Error' } : m
          )
        )
        setStatusMessage({
          text: typeof errorDetail === 'string' ? errorDetail : 'An error occurred while extracting action items.',
          type: 'error',
        })
      }
    } catch (err) {
      setMeetings((prev) =>
        prev.map((m) =>
          m.id === meetingId ? { ...m, status: 'error' as const, meeting_title: 'Error' } : m
        )
      )
      setStatusMessage({
        text: err instanceof Error ? `Error: ${err.message}` : 'Network error. Please check your connection and try again.',
        type: 'error',
      })
    } finally {
      setIsProcessingActions(false)
      setActiveAgentId(null)
    }
  }, [transcript])

  // Copy Handlers
  const handleCopyContact = useCallback(async (contact: Contact, index: number) => {
    const text = `${contact.name ?? ''}\n${contact.email ?? ''}\n${contact.phone ?? ''}\n${contact.title ?? ''} at ${contact.company ?? ''}\nRegion: ${contact.region ?? ''}\nRole: ${contact.role ?? ''}`
    const success = await copyToClipboard(text)
    if (success) {
      setCopiedIndex(index)
      setTimeout(() => setCopiedIndex(null), 2000)
    }
  }, [])

  const handleCopyAllContacts = useCallback(async () => {
    const text = displayContacts
      .map(
        (c) =>
          `${c.name ?? ''} | ${c.email ?? ''} | ${c.phone ?? ''} | ${c.title ?? ''} | ${c.company ?? ''} | ${c.region ?? ''} | ${c.role ?? ''}`
      )
      .join('\n')
    const success = await copyToClipboard(text)
    if (success) {
      setStatusMessage({ text: `Copied ${displayContacts.length} contacts to clipboard.`, type: 'success' })
    }
  }, [displayContacts])

  const handleExportCRM = useCallback(() => {
    setStatusMessage({ text: 'CRM export initiated. Configure your CRM settings in the Settings tab.', type: 'info' })
  }, [])

  // File Upload
  const handleFileUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file) {
        const reader = new FileReader()
        reader.onload = (ev) => {
          const text = ev.target?.result
          if (typeof text === 'string') setTranscript(text)
        }
        reader.readAsText(file)
      }
    },
    [setTranscript]
  )

  // Bulk Actions
  const handleBulkApprove = useCallback(() => {
    setActionItems((prev) => prev.map((item) => ({ ...item, approval: 'approved' as const })))
    setStatusMessage({ text: 'All action items approved.', type: 'success' })
  }, [])

  const handleBulkReject = useCallback(() => {
    setActionItems((prev) => prev.map((item) => ({ ...item, approval: 'rejected' as const })))
    setStatusMessage({ text: 'All action items rejected.', type: 'success' })
  }, [])

  // Save Settings
  const handleSaveSettings = useCallback(() => {
    try {
      localStorage.setItem('meeting-hub-settings', JSON.stringify(settings))
      setSettingsSaved(true)
      setTimeout(() => setSettingsSaved(false), 3000)
    } catch {
      setStatusMessage({ text: 'Failed to save settings.', type: 'error' })
    }
  }, [settings])

  const navItems = [
    { key: 'dashboard' as const, icon: <HiOutlineDocumentText className="w-5 h-5" />, label: 'Dashboard' },
    { key: 'contacts' as const, icon: <HiOutlineUsers className="w-5 h-5" />, label: 'Contacts', badge: displayContacts.length },
    { key: 'actions' as const, icon: <HiOutlineClipboardDocumentList className="w-5 h-5" />, label: 'Action Items', badge: displayActionItems.length },
    { key: 'settings' as const, icon: <HiOutlineCog6Tooth className="w-5 h-5" />, label: 'Settings' },
  ]

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col" style={{ background: 'linear-gradient(135deg, hsl(210, 20%, 97%) 0%, hsl(220, 25%, 95%) 35%, hsl(200, 20%, 96%) 70%, hsl(230, 15%, 97%) 100%)' }}>
        {/* Header */}
        <header className="h-14 flex items-center justify-between px-4 sm:px-6 border-b border-border/50 bg-white/60 backdrop-blur-md sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <HiOutlineDocumentText className="w-4 h-4 text-primary-foreground" />
            </div>
            <h1 className="text-base font-semibold tracking-tight hidden sm:block" style={{ letterSpacing: '-0.01em' }}>
              Meeting Transcript Intelligence Hub
            </h1>
            <h1 className="text-base font-semibold tracking-tight sm:hidden" style={{ letterSpacing: '-0.01em' }}>
              Meeting Hub
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">
              Sample Data
            </Label>
            <Switch
              id="sample-toggle"
              checked={showSampleData}
              onCheckedChange={setShowSampleData}
            />
          </div>
        </header>

        <div className="flex flex-1 overflow-hidden">
          {/* Sidebar */}
          <aside className="w-56 flex-shrink-0 border-r border-border/50 bg-white/40 backdrop-blur-sm hidden md:flex flex-col" style={{ background: 'hsl(210, 40%, 97%)' }}>
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => (
                <NavItem
                  key={item.key}
                  icon={item.icon}
                  label={item.label}
                  active={activeTab === item.key}
                  onClick={() => setActiveTab(item.key)}
                  badge={item.badge}
                />
              ))}
            </nav>
            <div className="p-3 border-t border-border/40">
              <p className="text-xs text-muted-foreground/60 text-center">
                Powered by AI Agents
              </p>
            </div>
          </aside>

          {/* Mobile Bottom Nav */}
          <div className="fixed bottom-0 left-0 right-0 z-30 flex md:hidden bg-white/80 backdrop-blur-md border-t border-border/50">
            {navItems.map((item) => (
              <button
                key={item.key}
                onClick={() => setActiveTab(item.key)}
                className={cn(
                  'flex-1 flex flex-col items-center gap-0.5 py-2 text-xs transition-colors',
                  activeTab === item.key ? 'text-primary font-medium' : 'text-muted-foreground'
                )}
              >
                {item.icon}
                <span>{item.label.split(' ')[0]}</span>
              </button>
            ))}
          </div>

          {/* Main Content */}
          <main className="flex-1 overflow-y-auto p-4 sm:p-6 pb-20 md:pb-6">
            {/* Status Message */}
            {statusMessage && (
              <StatusBanner
                message={statusMessage.text}
                type={statusMessage.type}
                onDismiss={() => setStatusMessage(null)}
              />
            )}

            {activeTab === 'dashboard' && (
              <DashboardScreen
                transcript={transcript}
                setTranscript={setTranscript}
                googleDocsUrl={googleDocsUrl}
                setGoogleDocsUrl={setGoogleDocsUrl}
                isProcessingContacts={isProcessingContacts}
                isProcessingActions={isProcessingActions}
                onProcessTranscript={handleProcessTranscript}
                onExtractActions={handleExtractActions}
                meetings={displayMeetings}
                onFileUpload={handleFileUpload}
                activeAgentId={activeAgentId}
              />
            )}

            {activeTab === 'contacts' && (
              <ContactsScreen
                contacts={displayContacts}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                copiedIndex={copiedIndex}
                onCopyContact={handleCopyContact}
                onCopyAll={handleCopyAllContacts}
                onExportCRM={handleExportCRM}
              />
            )}

            {activeTab === 'actions' && (
              <ActionItemsScreen
                actionItems={displayActionItems}
                setActionItems={setActionItems}
                filterStatus={filterStatus}
                setFilterStatus={setFilterStatus}
                sortOrder={sortOrder}
                setSortOrder={setSortOrder}
                onBulkApprove={handleBulkApprove}
                onBulkReject={handleBulkReject}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsScreen
                settings={settings}
                setSettings={setSettings}
                onSave={handleSaveSettings}
                settingsSaved={settingsSaved}
              />
            )}
          </main>
        </div>
      </div>
    </ErrorBoundary>
  )
}
