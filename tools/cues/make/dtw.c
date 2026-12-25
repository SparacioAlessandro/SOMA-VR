#include <stdlib.h>
#include <math.h>
// a: n x d, b: m x d; path[i] = matched column of row i (first)
void dtw(const float*a,int n,const float*b,int m,int d,int band,int*first){
 float*D=malloc(sizeof(float)*(size_t)n*m); unsigned char*P=malloc((size_t)n*m); 
 for(int i=0;i<n;i++){ double c=(double)i*m/n; for(int j=0;j<m;j++){ size_t k=(size_t)i*m+j; if(fabs(j-c)>band){D[k]=1e18f;continue;}
  float s=0; for(int q=0;q<d;q++){float x=a[i*d+q]-b[j*d+q]; s+=x*x;} s=sqrtf(s);
  float best=1e18f; unsigned char p=0; if(i==0&&j==0)best=0; if(i&&j&&D[k-m-1]+s<best){best=D[k-m-1]+s;p=1;} if(i&&D[k-m]+s*1.0f<best){best=D[k-m]+s;p=2;} if(j&&D[k-1]+s*1.0f<best){best=D[k-1]+s;p=3;}
  D[k]=(i==0&&j==0)?s:best; P[k]=p; } }
 int i=n-1,j=m-1; while(1){ first[i]=j; if(i==0&&j==0)break; unsigned char p=P[(size_t)i*m+j]; if(p==1){i--;j--;} else if(p==2)i--; else if(p==3)j--; else break; } free(D);free(P);}
