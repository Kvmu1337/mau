# Mochi the buddy (buddy-main.cjs): reading and fixing a Word document. (What is under Mochi: buddy-helper.ps1.)
#   word-read <title>       -> the whole document text, page by page
#   word-fix <title> <json> -> applies fixes as tracked changes, so you accept or reject them in Word
#   word-type <title> <txt> <end|cursor> -> types the text into the document live, a few letters at a time (Mochi Plus, beta 124)
#   word-structure <title>  -> the document as blocks in order: paragraphs (Word's own number, style, text) and tables
#                              (every cell, the empty ones listed), so Mochi sees what is really there (beta 127)
#   word-edit <title> <json> -> changes it: fills cells, adds rows, makes a table, ... (ops, see below), visibly, as ONE
#                              undo step ("Mochi"), so one Ctrl+Z takes back everything Mochi did (beta 127)
param([string]$mode, [string]$a, [string]$b, [string]$c)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8

function Out-Json($value) { $value | ConvertTo-Json -Compress -Depth 4 }

# Word says "busy, call again later" while it is saving or repaginating: wait a moment and retry
function Retry($block) {
  for ($i = 0; $i -lt 40; $i++) {
    try { return & $block }
    catch { $e = $_.Exception; while ($e.InnerException) { $e = $e.InnerException }
      if ($e.HResult -notin @(-2147418111, -2147417846)) { throw }; Start-Sleep -Milliseconds 250 }
  }
  throw "Word is busy. Try again in a moment."
}

function Get-Doc($title) {
  $word = [Runtime.InteropServices.Marshal]::GetActiveObject('Word.Application')
  foreach ($d in $word.Documents) {
    $base = [IO.Path]::GetFileNameWithoutExtension($d.Name)
    if ($title -like "*$($d.Name)*" -or ($base -and $title -like "$base*")) { return $d }
  }
  return $word.ActiveDocument
}

if ($mode -eq 'word-read') {
  Retry {
  $doc = Get-Doc $a
  $pages = [int]$doc.ComputeStatistics(2)   # wdStatisticPages
  $starts = @()
  for ($i = 1; $i -le $pages; $i++) { $starts += $doc.GoTo(1, 1, $i).Start }   # wdGoToPage, absolute
  $end = $doc.Content.End
  $parts = @()
  for ($i = 0; $i -lt $starts.Count; $i++) {
    $to = if ($i + 1 -lt $starts.Count) { $starts[$i + 1] } else { $end }
    if ($to -gt $starts[$i]) { $parts += "[page $($i + 1)]`n" + $doc.Range($starts[$i], $to).Text }
  }
  Out-Json @{ name = $doc.Name; pages = $pages; text = ($parts -join "`n") }
  }
  exit 0
}

if ($mode -eq 'word-fix') {
  $doc = Retry { Get-Doc $a }
  $fixes = Get-Content -Raw -Encoding UTF8 $b | ConvertFrom-Json
  $tracking = Retry { $doc.TrackRevisions }
  Retry { $doc.TrackRevisions = $true }
  $done = 0
  foreach ($f in $fixes) {
    # -ceq: a fix that only changes a capital ("friday" → "Friday") is still a fix (-eq ignores case)
    if (-not $f.find -or $f.find.Length -gt 250 -or $f.find -ceq $f.replace) { continue }
    # find the whole snippet, then change only the words that differ (pre/suf = characters that stay the same)
    $r = Retry { $doc.Content }
    # Execute(FindText, MatchCase, WholeWord, Wildcards, SoundsLike, AllForms, Forward, Wrap=stop)
    if (Retry { $r.Find.Execute($f.find, $true, $false, $false, $false, $false, $true, 0) }) {
      $mid = if ($null -ne $f.mid) { [string]$f.mid } else { [string]$f.replace }   # no pre/suf/mid: replace the whole snippet
      Retry { $r.SetRange($r.Start + [int]$f.pre, $r.End - [int]$f.suf); $r.Text = $mid }
      $done++
    }
  }
  Retry { $doc.TrackRevisions = $tracking }   # the fixes stay as tracked changes; your own typing is not tracked
  Out-Json @{ applied = $done; total = @($fixes).Count }
  exit 0
}

if ($mode -eq 'word-type') {
  # Mochi writes in Word while you watch: the window comes to the front, the text cursor goes to the end (or stays where it
  # is) and the words appear a few letters at a time, in about 10 seconds however long the text is
  $doc = Retry { Get-Doc $a }
  $text = ([IO.File]::ReadAllText($b, [Text.Encoding]::UTF8)) -replace "`r`n?", "`n"
  Retry { $doc.Activate() } | Out-Null
  try { $doc.ActiveWindow.Activate(); $doc.Application.Activate() } catch {}   # (to the front; Windows may keep focus elsewhere)
  $sel = Retry { $doc.Application.Selection }
  if ($c -ne 'cursor') {
    Retry { $sel.EndKey(6) } | Out-Null   # wdStory: the end of the document
    if ((Retry { $doc.Content.Text }).Trim().Length -gt 0) { Retry { $sel.TypeParagraph() } }
  }
  $step = [Math]::Max(1, [Math]::Ceiling($text.Length / 400))
  for ($i = 0; $i -lt $text.Length; $i += $step) {
    $part = $text.Substring($i, [Math]::Min($step, $text.Length - $i)).Split("`n")
    for ($k = 0; $k -lt $part.Count; $k++) {
      if ($k -gt 0) { Retry { $sel.TypeParagraph() } }
      if ($part[$k].Length) { $t = $part[$k]; Retry { $sel.TypeText($t) } }
    }
    Start-Sleep -Milliseconds 22
  }
  Out-Json @{ typed = $text.Length; name = $doc.Name }
  exit 0
}

# ---------- beta 127: Mochi SEES the document (tables too) and changes exactly what you asked ----------
# The user, 17 Nov: "all the feedback in a table" worked, then "a few rows are empty, fill everything in" and Mochi understood
# nothing, then removed the whole table. word-read flattens tables into plain text (empty cells are invisible) and Mochi could
# only type at the end. Now the AI gets every block in order and answers with ops that word-edit carries out one by one.

# a paragraph's or cell's text without Word's own marks (\r paragraph, \a end of cell, \v line break) and trimmed
function Clean-Text($t, $max) {
  $s = (([string]$t) -replace "[\r\a\v]+", ' ').Trim()
  if ($s.Length -gt $max) { $s = $s.Substring(0, $max) + '…' }
  return $s
}

if ($mode -eq 'word-structure') {
  Retry {
  $doc = Get-Doc $a
  $MAXP = 400; $MAXT = 30; $MAXCELLS = 1500   # big documents: the AI gets the start, and is told it is cut
  $tables = @()
  $tcount = [int]$doc.Tables.Count
  for ($i = 1; $i -le $tcount; $i++) { $t = $doc.Tables.Item($i); $tables += [pscustomobject]@{ n = $i; t = $t; start = [int]$t.Range.Start; end = [int]$t.Range.End; done = $false } }
  $blocks = New-Object System.Collections.ArrayList
  $pcount = [int]$doc.Paragraphs.Count
  $shown = 0; $cells = 0; $cut = $false
  for ($i = 1; $i -le $pcount; $i++) {
    if ($shown -ge $MAXP) { $cut = $true; break }
    $r = $doc.Paragraphs.Item($i).Range; $s = [int]$r.Start
    $inT = $null; foreach ($x in $tables) { if ($s -ge $x.start -and $s -lt $x.end) { $inT = $x; break } }
    if ($inT) {
      if (-not $inT.done) {
        $inT.done = $true; $shown++
        $t = $inT.t
        if ($inT.n -gt $MAXT -or $cells -ge $MAXCELLS) { [void]$blocks.Add([ordered]@{ table = $inT.n; skipped = $true }); $cut = $true }
        else {
          $rows = [int]$t.Rows.Count
          $list = @(); foreach ($cell in $t.Range.Cells) { $list += [pscustomobject]@{ r = [int]$cell.RowIndex; c = [int]$cell.ColumnIndex; text = (Clean-Text $cell.Range.Text 300) } }
          $cols = 0; foreach ($cell in $list) { if ($cell.c -gt $cols) { $cols = $cell.c } }
          $grid = New-Object System.Collections.ArrayList
          for ($ri = 0; $ri -lt $rows; $ri++) { $row = New-Object System.Collections.ArrayList; for ($ci = 0; $ci -lt $cols; $ci++) { [void]$row.Add($null) }; [void]$grid.Add($row) }
          $empty = New-Object System.Collections.ArrayList
          foreach ($cell in $list) {
            if ($cell.r -lt 1 -or $cell.r -gt $rows -or $cell.c -lt 1 -or $cell.c -gt $cols) { continue }
            $grid[$cell.r - 1][$cell.c - 1] = $cell.text   # (null stays: a merged cell, there is no such cell)
            if ($cell.text -eq '') { [void]$empty.Add("r$($cell.r)c$($cell.c)") }
            $cells++
          }
          [void]$blocks.Add([ordered]@{ table = $inT.n; rows = $rows; cols = $cols; cells = $grid; empty = $empty })
        }
        $i += [Math]::Max(0, [int]$t.Range.Paragraphs.Count - 1)   # (the table's own paragraphs: skipped in one go)
      }
      continue
    }
    $text = Clean-Text $r.Text 600
    if ($text -eq '') { continue }   # empty lines: not worth the AI's attention
    $style = ''; try { $style = [string]$r.Style.NameLocal } catch {}
    [void]$blocks.Add([ordered]@{ p = $i; style = $style; text = $text }); $shown++
  }
  $out = [ordered]@{ name = $doc.Name; paragraphs = $pcount; tables = $tcount; cut = $cut; blocks = $blocks }
  ConvertTo-Json -InputObject $out -Depth 8 -Compress
  }
  exit 0
}

if ($mode -eq 'word-edit') {
  # ops (the app checked them against word-structure first; numbers are the ones the AI saw, before any change):
  #   set_cell {table,row,col,text}  add_row {table,cells[]}  delete_row {table,row}  replace_paragraph {p,text}
  #   insert_paragraph {after,text}  make_table {after,header[],rows[][]}  append {text}      (after 0 = at the very start)
  $doc = Retry { Get-Doc $a }
  $ops = @(Get-Content -Raw -Encoding UTF8 $b | ConvertFrom-Json)
  $word = $doc.Application
  Retry { $doc.Activate() } | Out-Null
  try { $doc.ActiveWindow.Activate(); $word.Activate() } catch {}
  $pause = if ($ops.Count -gt 30) { 4 } else { 16 }

  # types the text where $rng is (an empty range), a few letters at a time, after scrolling there: you see it happen
  function Type-Into($rng, $text) {
    $rng.Select()
    try { $doc.ActiveWindow.ScrollIntoView($rng, $true) } catch {}
    $sel = $word.Selection
    $t = ([string]$text) -replace "`r`n?", "`n"
    $step = [Math]::Max(1, [Math]::Ceiling($t.Length / 40))
    for ($i = 0; $i -lt $t.Length; $i += $step) {
      $part = $t.Substring($i, [Math]::Min($step, $t.Length - $i)).Split("`n")
      for ($k = 0; $k -lt $part.Count; $k++) {
        if ($k -gt 0) { $sel.TypeParagraph() }
        if ($part[$k].Length) { $sel.TypeText($part[$k]) }
      }
      Start-Sleep -Milliseconds $pause
    }
  }
  # the inside of a cell (without its end-of-cell mark), emptied, ready to type in
  function Cell-Spot($cell) {
    $cr = $cell.Range.Duplicate
    [void]$cr.MoveEnd(1, -1)          # wdCharacter: one back, before the end-of-cell mark
    if ($cr.Text) { $cr.Text = '' }   # (old text goes: the app asked the user first when there was any)
    $cr.Collapse(1)                   # wdCollapseStart
    return $cr
  }
  # a new empty paragraph right after $after (0: at the very start); returns its range
  function New-Paragraph($after) {
    if ($null -eq $after) {
      $r0 = $doc.Range(0, 0); $r0.InsertParagraphBefore()
      return $doc.Paragraphs.Item(1).Range
    }
    $ar = $after.Duplicate; $ar.InsertParagraphAfter()
    return $ar.Paragraphs.Last.Range
  }

  # 1. every op finds its place first, in the document as the AI saw it (Word keeps these up to date while text changes)
  $plan = @()
  foreach ($o in $ops) {
    $x = [pscustomobject]@{ op = $o; spot = $null; error = $null }
    try {
      switch ([string]$o.op) {
        'set_cell'          { $x.spot = $doc.Tables.Item([int]$o.table).Cell([int]$o.row, [int]$o.col) }
        'add_row'           { $x.spot = $doc.Tables.Item([int]$o.table) }
        'delete_row'        { $x.spot = $doc.Tables.Item([int]$o.table).Rows.Item([int]$o.row) }
        'replace_paragraph' { $x.spot = $doc.Paragraphs.Item([int]$o.p).Range }
        'insert_paragraph'  { $x.spot = if ([int]$o.after -le 0) { $null } else { $doc.Paragraphs.Item([int]$o.after).Range } }
        'make_table'        { $x.spot = if ([int]$o.after -le 0) { $null } else { $doc.Paragraphs.Item([int]$o.after).Range } }
        'append'            { }
        default             { $x.error = "unknown op $($o.op)" }
      }
    } catch { $x.error = "$($o.op): " + ($_.Exception.Message -split "`n")[0] }
    $plan += $x
  }

  # 2. carry them out as ONE undo step; rows are deleted last (from the bottom up), so no row number moves under another op
  $ur = $null; try { $ur = $word.UndoRecord; $ur.StartCustomRecord('Mochi') } catch { $ur = $null }
  $done = 0; $errors = New-Object System.Collections.ArrayList
  $order = @($plan | Where-Object { [string]$_.op.op -ne 'delete_row' }) + @($plan | Where-Object { [string]$_.op.op -eq 'delete_row' } | Sort-Object { -[int]$_.op.row })
  $nextAfter = @{}   # several inserts after the same paragraph keep their order: each one goes after the previous one
  try {
    foreach ($x in $order) {
      $o = $x.op
      if ($x.error) { [void]$errors.Add($x.error); continue }
      try {
        switch ([string]$o.op) {
          'set_cell' { Type-Into (Cell-Spot $x.spot) $o.text }
          'replace_paragraph' {
            $pr = $x.spot.Duplicate; [void]$pr.MoveEnd(1, -1)   # (the paragraph mark stays, so does its style)
            $pr.Text = ''; $pr.Collapse(1); Type-Into $pr $o.text
          }
          'insert_paragraph' {
            $key = [string][int]$o.after; $anchor = if ($nextAfter.ContainsKey($key)) { $nextAfter[$key] } else { $x.spot }
            $np = New-Paragraph $anchor; $at = $np.Duplicate; $at.Collapse(1); Type-Into $at $o.text
            $nextAfter[$key] = $word.Selection.Paragraphs.Item(1).Range
          }
          'make_table' {
            $key = [string][int]$o.after; $anchor = if ($nextAfter.ContainsKey($key)) { $nextAfter[$key] } else { $x.spot }
            $header = @($o.header | Where-Object { $null -ne $_ }); $rows = @($o.rows)
            $cols = $header.Count; foreach ($row in $rows) { if (@($row).Count -gt $cols) { $cols = @($row).Count } }
            $nrows = $rows.Count + $(if ($header.Count) { 1 } else { 0 })
            if ($cols -lt 1 -or $nrows -lt 1) { throw 'make_table: no cells' }
            $np = New-Paragraph $anchor
            $np.InsertParagraphAfter()   # (an empty line after the new table: it never melts into a table below it)
            $t = $doc.Tables.Add($np.Paragraphs.First.Range, $nrows, $cols)
            $t.Borders.Enable = 1
            $r = 1
            if ($header.Count) { $t.Rows.Item(1).Range.Font.Bold = 1; for ($c = 1; $c -le $header.Count; $c++) { Type-Into (Cell-Spot $t.Cell(1, $c)) $header[$c - 1] }; $r = 2 }
            foreach ($row in $rows) { $cells = @($row); for ($c = 1; $c -le $cells.Count; $c++) { if ("$($cells[$c - 1])") { Type-Into (Cell-Spot $t.Cell($r, $c)) $cells[$c - 1] } }; $r++ }
            $after = $t.Range.Duplicate; $after.Collapse(0); $nextAfter[$key] = $after.Paragraphs.Item(1).Range
          }
          'add_row' {
            $t = $x.spot; $new = $t.Rows.Add(); $n = [int]$new.Index; $cells = @($o.cells)
            for ($c = 1; $c -le $cells.Count; $c++) { if ("$($cells[$c - 1])") { Type-Into (Cell-Spot $t.Cell($n, $c)) $cells[$c - 1] } }
          }
          'delete_row' { $x.spot.Range.Select(); try { $doc.ActiveWindow.ScrollIntoView($x.spot.Range, $true) } catch {}; Start-Sleep -Milliseconds 300; $x.spot.Delete() }
          'append' {
            $sel = $word.Selection; [void]$sel.EndKey(6)   # wdStory: the end of the document
            if ($doc.Content.Text.Trim().Length -gt 0) { $sel.TypeParagraph() }
            $end = $sel.Range; Type-Into $end $o.text
          }
        }
        $done++
      } catch { [void]$errors.Add("$($o.op): " + ($_.Exception.Message -split "`n")[0]) }
    }
  } finally { if ($ur) { try { $ur.EndCustomRecord() } catch {} } }
  ConvertTo-Json -InputObject ([ordered]@{ applied = $done; total = $ops.Count; errors = $errors; name = $doc.Name }) -Depth 4 -Compress
  exit 0
}

Out-Json @{ error = "unknown mode $mode" }
exit 1
