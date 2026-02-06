'use client'

import { useState, useEffect } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Loader2, CheckCircle, XCircle, AlertTriangle, FileText, Download, RefreshCw, ChevronDown, ChevronUp } from 'lucide-react'

// TypeScript Interfaces from actual agent responses
interface ModuleScore {
  score: number
  status: 'PASS' | 'REVIEW' | 'FAIL'
  key_findings: string[]
  recommendation: string
}

interface OrchestratorResponse {
  company_name: string
  screening_date: string
  overall_risk_score: number
  risk_level: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  overall_recommendation: 'APPROVE' | 'MANUAL_REVIEW' | 'REJECT'
  module_scores: {
    negative_list_screening: ModuleScore
    director_due_diligence: ModuleScore
    legal_case_analysis: ModuleScore
    transaction_analysis: ModuleScore
    website_verification: ModuleScore
  }
  critical_red_flags: string[]
  summary: string
  next_steps: string
}

interface ScreeningRecord {
  id: string
  company_name: string
  date: string
  risk_score: number
  risk_level: string
  recommendation: string
}

export default function Home() {
  const [view, setView] = useState<'dashboard' | 'results'>('dashboard')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Form data
  const [formData, setFormData] = useState({
    companyName: '',
    cin: '',
    gstin: '',
    websiteUrl: ''
  })

  // Results data
  const [results, setResults] = useState<OrchestratorResponse | null>(null)

  // Recent screenings
  const [recentScreenings, setRecentScreenings] = useState<ScreeningRecord[]>([])

  // Expanded sections for accordions
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set())

  // Load recent screenings from localStorage
  useEffect(() => {
    const stored = localStorage.getItem('yesbank_screenings')
    if (stored) {
      try {
        setRecentScreenings(JSON.parse(stored))
      } catch (e) {
        console.error('Failed to parse stored screenings:', e)
      }
    }
  }, [])

  // Save screening to localStorage
  const saveScreening = (response: OrchestratorResponse) => {
    const newRecord: ScreeningRecord = {
      id: Date.now().toString(),
      company_name: response.company_name,
      date: new Date().toISOString(),
      risk_score: response.overall_risk_score,
      risk_level: response.risk_level,
      recommendation: response.overall_recommendation
    }

    const updated = [newRecord, ...recentScreenings.slice(0, 9)] // Keep last 10
    setRecentScreenings(updated)
    localStorage.setItem('yesbank_screenings', JSON.stringify(updated))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.companyName.trim()) {
      setError('Company name is required')
      return
    }

    setLoading(true)
    setError(null)

    try {
      // Build message for orchestrator
      const message = `Run complete due diligence for '${formData.companyName}'${formData.cin ? ` with CIN ${formData.cin}` : ''}${formData.gstin ? ` and GSTIN ${formData.gstin}` : ''}${formData.websiteUrl ? ` and website ${formData.websiteUrl}` : ''}`

      const result = await callAIAgent(message, '6985cb6747aded3354d15337')

      if (result.success && result.response) {
        // Parse the response - handle both wrapped and direct formats
        let parsedData: OrchestratorResponse

        if (result.response.result) {
          // Response has status/result wrapper - not expected from orchestrator based on test data
          parsedData = result.response.result
        } else {
          // Direct response format (as per test data)
          parsedData = result.response as OrchestratorResponse
        }

        setResults(parsedData)
        saveScreening(parsedData)
        setView('results')
      } else {
        setError('Failed to get screening results. Please try again.')
      }
    } catch (err) {
      console.error('Screening error:', err)
      setError('An error occurred during screening. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleNewScreening = () => {
    setView('dashboard')
    setResults(null)
    setFormData({ companyName: '', cin: '', gstin: '', websiteUrl: '' })
    setError(null)
    setExpandedSections(new Set())
  }

  const toggleSection = (section: string) => {
    const newExpanded = new Set(expandedSections)
    if (newExpanded.has(section)) {
      newExpanded.delete(section)
    } else {
      newExpanded.add(section)
    }
    setExpandedSections(newExpanded)
  }

  const getRiskColor = (level: string) => {
    switch (level) {
      case 'LOW': return 'text-green-600 bg-green-50 border-green-200'
      case 'MEDIUM': return 'text-amber-600 bg-amber-50 border-amber-200'
      case 'HIGH': return 'text-orange-600 bg-orange-50 border-orange-200'
      case 'CRITICAL': return 'text-red-600 bg-red-50 border-red-200'
      default: return 'text-gray-600 bg-gray-50 border-gray-200'
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'PASS': return 'text-green-600 bg-green-50 border-green-200'
      case 'REVIEW': return 'text-amber-600 bg-amber-50 border-amber-200'
      case 'FAIL': return 'text-red-600 bg-red-50 border-red-200'
      default: return 'text-gray-600 bg-gray-50 border-gray-200'
    }
  }

  const getRecommendationColor = (recommendation: string) => {
    switch (recommendation) {
      case 'APPROVE': return 'bg-green-600'
      case 'MANUAL_REVIEW': return 'bg-amber-600'
      case 'REJECT': return 'bg-red-600'
      default: return 'bg-gray-600'
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'PASS': return <CheckCircle className="w-5 h-5" />
      case 'REVIEW': return <AlertTriangle className="w-5 h-5" />
      case 'FAIL': return <XCircle className="w-5 h-5" />
      default: return null
    }
  }

  const handleDownloadReport = () => {
    if (!results) return

    // Create a text report (simple implementation)
    const report = `
YES BANK MERCHANT DUE DILIGENCE REPORT
=====================================

Company Name: ${results.company_name}
Screening Date: ${results.screening_date}

OVERALL ASSESSMENT
------------------
Risk Score: ${results.overall_risk_score}/100
Risk Level: ${results.risk_level}
Recommendation: ${results.overall_recommendation}

MODULE SCORES
-------------
1. Negative List Screening: ${results.module_scores.negative_list_screening.score}/100 - ${results.module_scores.negative_list_screening.status}
2. Director Due Diligence: ${results.module_scores.director_due_diligence.score}/100 - ${results.module_scores.director_due_diligence.status}
3. Legal Case Analysis: ${results.module_scores.legal_case_analysis.score}/100 - ${results.module_scores.legal_case_analysis.status}
4. Transaction Analysis: ${results.module_scores.transaction_analysis.score}/100 - ${results.module_scores.transaction_analysis.status}
5. Website Verification: ${results.module_scores.website_verification.score}/100 - ${results.module_scores.website_verification.status}

CRITICAL RED FLAGS
------------------
${results.critical_red_flags.length > 0 ? results.critical_red_flags.map(flag => `- ${flag}`).join('\n') : 'None identified'}

SUMMARY
-------
${results.summary}

NEXT STEPS
----------
${results.next_steps}

KEY FINDINGS
------------
Negative List Screening:
${results.module_scores.negative_list_screening.key_findings.map(f => `- ${f}`).join('\n')}
Recommendation: ${results.module_scores.negative_list_screening.recommendation}

Director Due Diligence:
${results.module_scores.director_due_diligence.key_findings.map(f => `- ${f}`).join('\n')}
Recommendation: ${results.module_scores.director_due_diligence.recommendation}

Legal Case Analysis:
${results.module_scores.legal_case_analysis.key_findings.map(f => `- ${f}`).join('\n')}
Recommendation: ${results.module_scores.legal_case_analysis.recommendation}

Transaction Analysis:
${results.module_scores.transaction_analysis.key_findings.map(f => `- ${f}`).join('\n')}
Recommendation: ${results.module_scores.transaction_analysis.recommendation}

Website Verification:
${results.module_scores.website_verification.key_findings.map(f => `- ${f}`).join('\n')}
Recommendation: ${results.module_scores.website_verification.recommendation}

Generated: ${new Date().toLocaleString()}
    `.trim()

    // Create download
    const blob = new Blob([report], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${results.company_name.replace(/[^a-zA-Z0-9]/g, '_')}_due_diligence_report.txt`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  if (view === 'dashboard') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50">
        {/* Header */}
        <div className="bg-white border-b border-gray-200 shadow-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-[#00529B] rounded-lg flex items-center justify-center text-white font-bold text-xl">
                YB
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Yes Bank</h1>
                <p className="text-sm text-gray-600">Merchant Due Diligence System</p>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Input Card */}
          <Card className="mb-8 shadow-lg">
            <CardHeader className="bg-gradient-to-r from-[#00529B] to-blue-700 text-white">
              <CardTitle className="text-2xl">Corporate Merchant Onboarding</CardTitle>
              <CardDescription className="text-blue-100">
                Enter company details to initiate comprehensive due diligence screening
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Company Name <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="text"
                    placeholder="Enter company name"
                    value={formData.companyName}
                    onChange={(e) => setFormData(prev => ({ ...prev, companyName: e.target.value }))}
                    className="w-full"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      CIN (Optional)
                    </label>
                    <Input
                      type="text"
                      placeholder="Corporate Identification Number"
                      value={formData.cin}
                      onChange={(e) => setFormData(prev => ({ ...prev, cin: e.target.value }))}
                      className="w-full"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      GSTIN (Optional)
                    </label>
                    <Input
                      type="text"
                      placeholder="GST Identification Number"
                      value={formData.gstin}
                      onChange={(e) => setFormData(prev => ({ ...prev, gstin: e.target.value }))}
                      className="w-full"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Website URL (Optional)
                  </label>
                  <Input
                    type="text"
                    placeholder="https://example.com"
                    value={formData.websiteUrl}
                    onChange={(e) => setFormData(prev => ({ ...prev, websiteUrl: e.target.value }))}
                    className="w-full"
                  />
                </div>

                {error && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm">
                    {error}
                  </div>
                )}

                <Button
                  type="submit"
                  className="w-full bg-[#00529B] hover:bg-blue-800 text-white py-6 text-lg font-semibold"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                      Screening in progress...
                    </>
                  ) : (
                    'Run Due Diligence'
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Recent Screenings */}
          {recentScreenings.length > 0 && (
            <Card className="shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-gray-600" />
                  Recent Screenings
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Company
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Date
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Risk Score
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {recentScreenings.map((record) => (
                        <tr key={record.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3 text-sm font-medium text-gray-900">
                            {record.company_name}
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-600">
                            {new Date(record.date).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-3 text-sm">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getRiskColor(record.risk_level)}`}>
                              {record.risk_score}/100
                            </span>
                          </td>
                          <td className="px-4 py-3 text-sm">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getRiskColor(record.risk_level)}`}>
                              {record.risk_level}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    )
  }

  // Results View
  if (view === 'results' && results) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50">
        {/* Header */}
        <div className="bg-white border-b border-gray-200 shadow-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-[#00529B] rounded-lg flex items-center justify-center text-white font-bold text-xl">
                  YB
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-gray-900">Yes Bank</h1>
                  <p className="text-sm text-gray-600">Due Diligence Results</p>
                </div>
              </div>
              <Button
                onClick={handleNewScreening}
                variant="outline"
                className="flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                New Screening
              </Button>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Company Info */}
          <div className="mb-6">
            <h2 className="text-3xl font-bold text-gray-900">{results.company_name}</h2>
            <p className="text-gray-600">Screening Date: {results.screening_date}</p>
          </div>

          {/* Risk Score Gauge and Decision Banner */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
            {/* Risk Score Gauge */}
            <Card className="lg:col-span-1 shadow-lg">
              <CardHeader className="text-center">
                <CardTitle>Overall Risk Score</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col items-center">
                <div className="relative w-48 h-48 mb-4">
                  <svg className="w-48 h-48 transform -rotate-90">
                    <circle
                      cx="96"
                      cy="96"
                      r="80"
                      stroke="#e5e7eb"
                      strokeWidth="16"
                      fill="none"
                    />
                    <circle
                      cx="96"
                      cy="96"
                      r="80"
                      stroke={
                        results.risk_level === 'LOW' ? '#2E8B57' :
                        results.risk_level === 'MEDIUM' ? '#F59E0B' :
                        results.risk_level === 'HIGH' ? '#F97316' : '#DC3545'
                      }
                      strokeWidth="16"
                      fill="none"
                      strokeDasharray={`${(results.overall_risk_score / 100) * 502.4} 502.4`}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center">
                      <div className="text-4xl font-bold text-gray-900">
                        {results.overall_risk_score}
                      </div>
                      <div className="text-sm text-gray-600">/ 100</div>
                    </div>
                  </div>
                </div>
                <span className={`inline-flex items-center px-4 py-2 rounded-full text-sm font-bold border-2 ${getRiskColor(results.risk_level)}`}>
                  {results.risk_level} RISK
                </span>
              </CardContent>
            </Card>

            {/* Decision Banner */}
            <Card className="lg:col-span-2 shadow-lg">
              <CardHeader>
                <CardTitle>Auto-Recommendation</CardTitle>
              </CardHeader>
              <CardContent>
                <div className={`${getRecommendationColor(results.overall_recommendation)} text-white rounded-lg p-6 mb-4`}>
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <div className="text-sm font-medium opacity-90 mb-1">Decision</div>
                      <div className="text-3xl font-bold">{results.overall_recommendation.replace('_', ' ')}</div>
                    </div>
                    {results.overall_recommendation === 'APPROVE' && <CheckCircle className="w-16 h-16" />}
                    {results.overall_recommendation === 'MANUAL_REVIEW' && <AlertTriangle className="w-16 h-16" />}
                    {results.overall_recommendation === 'REJECT' && <XCircle className="w-16 h-16" />}
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <h4 className="font-semibold text-gray-900 mb-2">Summary</h4>
                    <p className="text-gray-700 text-sm">{results.summary}</p>
                  </div>

                  {results.critical_red_flags.length > 0 && (
                    <div>
                      <h4 className="font-semibold text-red-600 mb-2 flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4" />
                        Critical Red Flags
                      </h4>
                      <ul className="list-disc list-inside text-sm text-gray-700 space-y-1">
                        {results.critical_red_flags.map((flag, idx) => (
                          <li key={idx}>{flag}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div>
                    <h4 className="font-semibold text-gray-900 mb-2">Next Steps</h4>
                    <p className="text-gray-700 text-sm">{results.next_steps}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Module Summary Cards */}
          <div className="mb-8">
            <h3 className="text-xl font-bold text-gray-900 mb-4">Module Screening Results</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
              {Object.entries(results.module_scores).map(([key, module]) => (
                <Card key={key} className="shadow-md hover:shadow-lg transition-shadow">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium text-gray-600">
                      {key.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between mb-3">
                      <div className="text-3xl font-bold text-gray-900">{module.score}</div>
                      <span className={`inline-flex items-center px-2 py-1 rounded-md text-xs font-bold border ${getStatusColor(module.status)}`}>
                        {getStatusIcon(module.status)}
                        <span className="ml-1">{module.status}</span>
                      </span>
                    </div>
                    <div className="text-xs text-gray-600">
                      {module.key_findings.length} finding{module.key_findings.length !== 1 ? 's' : ''}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          {/* Detailed Findings Accordions */}
          <div className="mb-8">
            <h3 className="text-xl font-bold text-gray-900 mb-4">Detailed Findings</h3>
            <div className="space-y-4">
              {Object.entries(results.module_scores).map(([key, module]) => {
                const isExpanded = expandedSections.has(key)
                return (
                  <Card key={key} className="shadow-md">
                    <CardHeader
                      className="cursor-pointer hover:bg-gray-50 transition-colors"
                      onClick={() => toggleSection(key)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold border ${getStatusColor(module.status)}`}>
                            {module.status}
                          </span>
                          <CardTitle className="text-lg">
                            {key.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                          </CardTitle>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-2xl font-bold text-gray-900">{module.score}/100</div>
                          {isExpanded ? (
                            <ChevronUp className="w-5 h-5 text-gray-600" />
                          ) : (
                            <ChevronDown className="w-5 h-5 text-gray-600" />
                          )}
                        </div>
                      </div>
                    </CardHeader>
                    {isExpanded && (
                      <CardContent className="border-t border-gray-200 pt-4">
                        <div className="space-y-4">
                          <div>
                            <h4 className="font-semibold text-gray-900 mb-2">Key Findings</h4>
                            {module.key_findings.length > 0 ? (
                              <ul className="list-disc list-inside text-sm text-gray-700 space-y-1">
                                {module.key_findings.map((finding, idx) => (
                                  <li key={idx}>{finding}</li>
                                ))}
                              </ul>
                            ) : (
                              <p className="text-sm text-gray-600 italic">No findings to report</p>
                            )}
                          </div>
                          <div>
                            <h4 className="font-semibold text-gray-900 mb-2">Recommendation</h4>
                            <p className="text-sm text-gray-700">{module.recommendation}</p>
                          </div>
                        </div>
                      </CardContent>
                    )}
                  </Card>
                )
              })}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-4 justify-center">
            <Button
              onClick={handleDownloadReport}
              className="bg-[#00529B] hover:bg-blue-800 text-white px-8 py-6 text-lg"
            >
              <Download className="w-5 h-5 mr-2" />
              Download Report
            </Button>
            <Button
              onClick={handleNewScreening}
              variant="outline"
              className="px-8 py-6 text-lg"
            >
              <RefreshCw className="w-5 h-5 mr-2" />
              New Screening
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return null
}
