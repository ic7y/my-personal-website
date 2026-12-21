import { readMultipartFormData } from 'h3'
import type { H3Event } from 'h3'
// 使用自包含的 ESM 入口，避免 Nitro 开发模式把 CJS 依赖 cpexcel.js
// 外置成裸 Windows 路径（D:\...），导致 Node ESM 加载器报错。
import * as XLSX from 'xlsx/xlsx.mjs'

export function pickColumn(row: Record<string, any>, keys: string[]): string {
  const normalized: Record<string, any> = {}
  for (const [key, value] of Object.entries(row || {})) {
    normalized[String(key).replace(/\s|_/g, '').toLowerCase()] = value
  }
  for (const key of keys) {
    const value = normalized[key.replace(/\s|_/g, '').toLowerCase()]
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim()
  }
  return ''
}

/** 同时支持 multipart Excel 文件与 JSON rows（便于接口测试）。 */
export async function readTableRows(event: H3Event): Promise<{ rows: Record<string, any>[]; mode: string; action: string; options: Record<string, any> }> {
  const form = await readMultipartFormData(event).catch(() => null)
  if (form?.length) {
    const filePart = form.find((part) => part.name === 'file' && part.data?.length)
    const options: Record<string, any> = {}
    for (const part of form) {
      if (part.name && part.name !== 'file') options[part.name] = part.data?.toString() ?? ''
    }
    const mode = String(options.mode || 'append')
    const action = String(options.action || '')
    if (!filePart) throw new Error('请选择 Excel 文件')
    const workbook = XLSX.read(filePart.data, { type: 'buffer' })
    const sheet = workbook.Sheets[workbook.SheetNames[0]]
    if (!sheet) throw new Error('Excel 中没有可读取的工作表')
    return { rows: XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: '' }), mode, action, options }
  }
  const body = await readBody(event).catch(() => ({})) as Record<string, any>
  return {
    rows: Array.isArray(body?.rows) ? body.rows : [],
    mode: String(body?.mode || 'append'),
    action: String(body?.action || ''),
    options: body && typeof body === 'object' ? body : {}
  }
}

/** 兼容 multipart 字符串与 JSON 布尔值的开关解析。 */
export function optionFlag(value: any, defaultValue: boolean): boolean {
  if (value === undefined || value === null || value === '') return defaultValue
  if (typeof value === 'boolean') return value
  return ['1', 'true', 'yes', 'on'].includes(String(value).trim().toLowerCase())
}

export function buildXlsx(rows: Record<string, any>[], sheetName = '结果'): Buffer {
  const workbook = XLSX.utils.book_new()
  const sheet = XLSX.utils.json_to_sheet(rows.length ? rows : [{ 提示: '暂无数据' }])
  XLSX.utils.book_append_sheet(workbook, sheet, sheetName)
  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer
}
