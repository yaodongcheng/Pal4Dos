# Build a local-only sprite atlas from the supplied 2560x1440 UI sheets.
param([string]$Source,[string]$Output)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$atlas=[Drawing.Bitmap]::new(4096,2048)
$g=[Drawing.Graphics]::FromImage($atlas)
$g.CompositingMode=[Drawing.Drawing2D.CompositingMode]::SourceCopy
$g.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
$g.PixelOffsetMode=[Drawing.Drawing2D.PixelOffsetMode]::Half
function Read-MenuSheet([string]$suffix) {
 if ($script:sheet) {$script:sheet.Dispose()}
 $file=Join-Path $Source ("神界原罪2"+$suffix+".png")
 $script:sheet=[Drawing.Image]::FromFile($file)
 if($sheet.Width -ne 2560 -or $sheet.Height -ne 1440){throw $file}
}
function Copy-MenuSprite([int]$x,[int]$y,[int]$w,[int]$h,[int]$left,[int]$top,[int]$width=$w,[int]$height=$h) {
 $g.DrawImage($sheet,[Drawing.Rectangle]::new($left,$top,$width,$height),$x,$y,$w,$h,[Drawing.GraphicsUnit]::Pixel)
}
function Copy-ButtonFrame($x,$y,$w,$h,$left,$top,$gap,$above,$below) {
 # The original bevel and the highlights above and below the label are continuous.
 # Reconstruct only the ink box. Sample both clean flanks at native scale,
 # on the same row so the bevels never bleed down into the face. Fade the
 # donor texture out in the blank margin on all four sides of the lettering.
 Copy-MenuSprite $x $y $w $h $left $top
 $a=[int](($w-$gap)/2)
 $b=$a+$gap
 $pitch=if($w -lt 300){42}else{54}
 $fade=if($w -lt 300){11}else{20}
 for($j=$above-2;$j -lt $below+3;$j++){
  $v=[math]::Min(1.0,[math]::Min($j-$above+3,$below+3-$j)/4.0)
  for($i=$a-$fade+1;$i -lt $b+$fade;$i++){
   $u=[math]::Min(1.0,[math]::Min($i-$a+$fade,$b+$fade-$i)/$fade)
   $weight=$u*$u*(3-2*$u)*$v*$v*(3-2*$v)
   $dx=$i-$w/2
   $r=[math]::Max(0.0,[math]::Min(1.0,0.5+$dx/28))
   $r=$r*$r*(3-2*$r)
   $px=$x+$i
   $py=$y+$j
   $orig=$sheet.GetPixel($px,$py)
   $west=$sheet.GetPixel(($px-$pitch),$py)
   $east=$sheet.GetPixel(($px+$pitch),$py)
   $light=1.0+($pitch/140.0)
   $l=(1-$r)*$weight*$light
   $r=$r*$weight*$light
   $red=$west.R*$l+$east.R*$r+$orig.R*(1-$weight)
   $green=$west.G*$l+$east.G*$r+$orig.G*(1-$weight)
   $blue=$west.B*$l+$east.B*$r+$orig.B*(1-$weight)
   $atlas.SetPixel(($left+$i),($top+$j),[Drawing.Color]::FromArgb([int]$red,[int]$green,[int]$blue))
  }
 }
}
Read-MenuSheet '主界面'
# Mirror a clean, full-width strip at the centres of the metal studs. Keep
# the grain at native pitch instead of stretching separate rail and body tiles.
for ($i=0;$i -lt 1440;$i++){
 $row=1263+112-[Math]::Abs(112-($i%224))
 Copy-MenuSprite 1610 $row 586 1 0 $i
}
# The two-character entry uses the same frame and leaves more original texture.
Copy-ButtonFrame 1663 887 480 70 600 0 64 17 49
Copy-ButtonFrame 1701 525 404 42 600 72 48 9 33
Read-MenuSheet '新存档界面'
Copy-MenuSprite 816 500 928 452 600 150
Copy-MenuSprite 973 706 158 58 984 209 172 58
Copy-MenuSprite 993 636 112 48 930 281 270 48
Copy-ButtonFrame 1040 788 480 70 600 610 68 13 47
Copy-ButtonFrame 1176 863 208 44 1082 610 52 7 33
Read-MenuSheet '确认弹窗'
Copy-MenuSprite 816 500 928 452 600 700
Copy-MenuSprite 973 577 194 61 982 763 185 61
Copy-MenuSprite 975 673 139 50 932 875 273 50
Read-MenuSheet '保存界面'
Copy-MenuSprite 560 2 1440 1352 1540 0
Copy-MenuSprite 710 13 250 25 2200 11 120 25
Copy-MenuSprite 635 54 646 11 1615 46 646 1232
Copy-MenuSprite 733 1284 155 53 1713 1282 516 55
Copy-MenuSprite 1288 48 648 359 2268 46
Copy-MenuSprite 1450 514 325 24 2430 471 325 40
Copy-MenuSprite 1318 913 590 150 2298 641 590 172
Copy-MenuSprite 1290 930 646 176 2270 928 646 282
Copy-ButtonFrame 1380 1281 464 70 600 1160 66 13 48
Copy-MenuSprite 777 82 368 48 600 1232
Read-MenuSheet 'Loading加载界面'
Copy-MenuSprite 0 139 2560 37 600 1400
Copy-MenuSprite 1238 137 84 59 1838 1398
Copy-MenuSprite 0 1240 2560 40 600 1460
Copy-MenuSprite 630 1280 1300 84 600 1502
Copy-MenuSprite 1870 1315 10 10 643 1537 1214 10
$sheet.Dispose()
# Use the horizontal brush lettering and red seal from the pale area of
# ZOL 977. Key the surrounding paper out of the local sprite, retaining ink.
$gallery=Join-Path (Split-Path (Split-Path $Source)) '仙剑四壁纸'
$mark=[Drawing.Bitmap]::new((Join-Path $gallery '977.jpg'))
if($mark.Width -ne 1024 -or $mark.Height -ne 768){throw 'Expected 1024x768 ZOL 977'}
$outline=[Drawing.Drawing2D.GraphicsPath]::new()
$outline.AddPolygon([Drawing.Point[]]@(
 $(foreach($pair in '0,218 0,171 34,156 54,117 76,118 76,149 90,143 103,147 109,123 134,124 145,149 165,155 210,109 223,111 257,85 271,77 270,55 286,49 310,29 336,48 353,59 355,86 395,106 408,131 435,136 462,174 674,179 674,191 598,193 615,219 678,215 684,275 617,280 612,246 565,285 548,268 372,266 352,278 347,298 311,328 275,301 265,272 230,254 203,254 222,236 0,233'.Split(' ')){
    $xy=$pair.Split(',');[Drawing.Point]::new([int]$xy[0],[int]$xy[1])
 })
))
$sprite=[Drawing.Bitmap]::new(686,304)
for($y=26;$y -lt 330;$y++){
 for($x=0;$x -lt 686;$x++){
  if(!$outline.IsVisible($x,$y)){continue}
  if(($x -lt 19 -and $y -lt 214) -or ($x -lt 47 -and $y -gt 198 -and $y -lt 217)){continue}
  if($x -gt 76 -and $x -lt 104 -and $y -lt 158){continue}
  $p=$mark.GetPixel($x+300,$y+415)
  if($x -ge 628 -and $x -le 669 -and $y -gt 225 -and $y -lt 267){$alpha=255}
  else {
   $ink=209-[Math]::Min([int]$p.R,[Math]::Min([int]$p.G,[int]$p.B))
   if($ink -le 0){continue}
   $alpha=[Math]::Min(255,$ink*4)
  }
  $sprite.SetPixel($x,($y-26),[Drawing.Color]::FromArgb($alpha,$p))
 }
}
$g.DrawImageUnscaled($sprite,3000,0)
$sprite.Dispose();$mark.Dispose();$outline.Dispose()
$g.Dispose()
$atlas.Save($Output,[Drawing.Imaging.ImageFormat]::Png)
$atlas.Dispose()
